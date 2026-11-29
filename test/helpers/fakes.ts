import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ConfigSource, StateRepository, Lock, Clock } from '../../src/core/ports.ts';
import type { Offering, Learner, EnrollmentState } from '../../src/core/types.ts';

const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data');
const readJson = (name: string) => JSON.parse(fs.readFileSync(path.join(dataDir, name), 'utf8'));

export const emptyState = (): EnrollmentState => ({ enrolled: [], waitlist: [], nextSeq: 1 });

// In-memory fake for both ports; counts saveState calls and keeps its own copies.
export class FakeStore implements ConfigSource, StateRepository {
  offering: Offering = readJson('offering.json');
  learners: Learner[] = readJson('learners.json');
  state: EnrollmentState = emptyState();
  saveCount = 0;
  failWith: Error | null = null;

  async loadOffering(): Promise<Offering> { if (this.failWith) throw this.failWith; return structuredClone(this.offering); }
  async loadLearners(): Promise<Learner[]> { if (this.failWith) throw this.failWith; return structuredClone(this.learners); }
  async loadState(): Promise<EnrollmentState> { if (this.failWith) throw this.failWith; return structuredClone(this.state); }
  async saveState(next: EnrollmentState): Promise<void> { this.saveCount += 1; this.state = structuredClone(next); }
}

export class PassThroughLock implements Lock {
  depth = 0;
  async withLock<T>(fn: () => Promise<T>): Promise<T> {
    this.depth += 1;
    try { return await fn(); } finally { this.depth -= 1; }
  }
}

export class FixedClock implements Clock {
  now(): string { return '2026-01-01T00:00:00.000Z'; }
}

// A lock that fails the way the real file lock does when it cannot be acquired in time.
export class TimeoutLock implements Lock {
  async withLock<T>(_fn: () => Promise<T>): Promise<T> {
    throw Object.assign(new Error('Could not get the lock in time.'), { code: 'LOCK_TIMEOUT' });
  }
}
