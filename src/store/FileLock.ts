import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Lock } from '../core/ports.ts';

export interface FileLockOptions {
  timeoutMs?: number;
  retryMs?: number;
  staleMs?: number;
  guardStaleMs?: number;
  // Test-only pause points.
  hooks?: { afterStaleDetected?: () => void | Promise<void> };
}

interface Snapshot {
  mtimeMs: number;
  content: string;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const errCode = (err: unknown): string | undefined => (err as { code?: string } | null)?.code;

export class FileLock implements Lock {
  private readonly lockPath: string;
  private readonly guardPath: string;
  private readonly timeoutMs: number;
  private readonly retryMs: number;
  private readonly staleMs: number;
  private readonly guardStaleMs: number;
  private readonly hooks: NonNullable<FileLockOptions['hooks']>;

  constructor(dataDir: string, options: FileLockOptions = {}) {
    this.lockPath = path.join(dataDir, 'state.json.lock');
    this.guardPath = path.join(dataDir, 'state.json.lock.guard');
    this.timeoutMs = options.timeoutMs ?? 5000;
    this.retryMs = options.retryMs ?? 25;
    this.staleMs = options.staleMs ?? 30000;
    this.guardStaleMs = options.guardStaleMs ?? 5000;
    this.hooks = options.hooks ?? {};
  }

  async withLock<T>(fn: () => Promise<T>): Promise<T> {
    const token = await this.acquire();
    try {
      return await fn();
    } finally {
      await this.release(token);
    }
  }

  private timeout(file: string): Error {
    const err = new Error(`Could not get the lock in time: ${file}`) as Error & { code: string; path: string };
    err.code = 'LOCK_TIMEOUT';
    err.path = file;
    return err;
  }

  private async acquire(): Promise<string> {
    const deadline = Date.now() + this.timeoutMs;
    const token = crypto.randomBytes(12).toString('hex');
    for (;;) {
      if (await this.tryCreate(this.lockPath, JSON.stringify({ pid: process.pid, token, createdAt: new Date().toISOString() }))) {
        return token;
      }
      const snapshot = await this.snapshot();
      if (snapshot === null) continue; // lock vanished: compete again at once
      if (Date.now() - snapshot.mtimeMs <= this.staleMs) {
        if (Date.now() >= deadline) throw this.timeout(this.lockPath);
        await sleep(this.retryMs);
        continue;
      }
      if (Date.now() >= deadline) throw this.timeout(this.lockPath);
      await this.takeover(snapshot, deadline);
    }
  }

  // Creates the file with 'wx'. Returns false when it already exists.
  private async tryCreate(file: string, content: string): Promise<boolean> {
    let handle;
    try {
      handle = await fs.open(file, 'wx');
    } catch (err) {
      if (errCode(err) === 'EEXIST') return false;
      throw err;
    }
    try {
      await handle.writeFile(content);
    } finally {
      await handle.close();
    }
    return true;
  }

  private async snapshot(): Promise<Snapshot | null> {
    try {
      const stat = await fs.stat(this.lockPath);
      const content = await fs.readFile(this.lockPath, 'utf8');
      return { mtimeMs: stat.mtimeMs, content };
    } catch (err) {
      if (errCode(err) === 'ENOENT') return null;
      throw err;
    }
  }

  private async takeover(snapshot: Snapshot, deadline: number): Promise<void> {
    await this.hooks.afterStaleDetected?.();
    await this.acquireGuard(deadline);
    try {
      const current = await this.snapshot();
      if (
        current !== null &&
        current.mtimeMs === snapshot.mtimeMs &&
        current.content === snapshot.content &&
        Date.now() - current.mtimeMs > this.staleMs
      ) {
        await this.remove(this.lockPath);
      }
    } finally {
      await this.remove(this.guardPath);
    }
  }

  private async acquireGuard(deadline: number): Promise<void> {
    for (;;) {
      if (await this.tryCreate(this.guardPath, String(process.pid))) return;
      try {
        const stat = await fs.stat(this.guardPath);
        if (Date.now() - stat.mtimeMs > this.guardStaleMs) {
          await this.remove(this.guardPath);
          continue;
        }
      } catch (err) {
        if (errCode(err) === 'ENOENT') continue;
        throw err;
      }
      if (Date.now() >= deadline) throw this.timeout(this.guardPath);
      await sleep(this.retryMs);
    }
  }

  private async release(token: string): Promise<void> {
    let text: string;
    try {
      text = await fs.readFile(this.lockPath, 'utf8');
    } catch (err) {
      if (errCode(err) === 'ENOENT') return;
      throw err;
    }
    let owner: unknown;
    try {
      owner = (JSON.parse(text) as { token?: unknown }).token;
    } catch {
      return;
    }
    if (owner === token) await this.remove(this.lockPath);
  }

  // Delete with up to 5 retries on errors Windows can raise briefly. Ignores ENOENT.
  private async remove(file: string): Promise<void> {
    for (let attempt = 0; ; attempt++) {
      try {
        await fs.unlink(file);
        return;
      } catch (err) {
        const code = errCode(err);
        if (code === 'ENOENT') return;
        if ((code === 'EPERM' || code === 'EBUSY' || code === 'EACCES') && attempt < 5) {
          await sleep(10);
          continue;
        }
        throw err;
      }
    }
  }
}
