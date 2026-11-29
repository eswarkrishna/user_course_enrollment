import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { FileLock } from '../src/store/FileLock.ts';

const quick = { timeoutMs: 300, retryMs: 10, staleMs: 100, guardStaleMs: 100 };
const dirs: string[] = [];

function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'enroll-lock-'));
  dirs.push(dir);
  return dir;
}
const lockPath = (dir: string) => path.join(dir, 'state.json.lock');
const guardPath = (dir: string) => path.join(dir, 'state.json.lock.guard');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const content = (token: string) => JSON.stringify({ pid: 1, token, createdAt: new Date().toISOString() });
function writeLock(dir: string, token: string, ageMs: number): void {
  fs.writeFileSync(lockPath(dir), content(token));
  const t = new Date(Date.now() - ageMs);
  fs.utimesSync(lockPath(dir), t, t);
}
function leftovers(dir: string): string[] {
  return fs.readdirSync(dir).filter((f) => f.startsWith('state.json.lock'));
}

test('7 withLock returns the result and removes the lock file', async () => {
  const dir = tempDir();
  const result = await new FileLock(dir, quick).withLock(async () => {
    assert.ok(fs.existsSync(lockPath(dir)));
    return 42;
  });
  assert.equal(result, 42);
  assert.deepEqual(leftovers(dir), []);
});

test('8 an error from fn propagates and the lock is removed', async () => {
  const dir = tempDir();
  await assert.rejects(
    new FileLock(dir, quick).withLock(async () => {
      throw new Error('boom');
    }),
    /boom/,
  );
  assert.deepEqual(leftovers(dir), []);
});

test('9 a second call waits for the first to finish', async () => {
  const dir = tempDir();
  const lock = new FileLock(dir, { ...quick, staleMs: 5000, timeoutMs: 2000 });
  const events: string[] = [];
  const first = lock.withLock(async () => {
    events.push('1 start');
    await sleep(80);
    events.push('1 end');
  });
  await sleep(10);
  const second = lock.withLock(async () => {
    events.push('2 start');
    events.push('2 end');
  });
  await Promise.all([first, second]);
  assert.deepEqual(events, ['1 start', '1 end', '2 start', '2 end']);
});

test('10 a fresh lock times out with LOCK_TIMEOUT naming the lock file', async () => {
  const dir = tempDir();
  writeLock(dir, 'other', 0);
  await assert.rejects(new FileLock(dir, { ...quick, staleMs: 5000 }).withLock(async () => 1), (err: any) => {
    assert.equal(err.code, 'LOCK_TIMEOUT');
    assert.equal(err.path, lockPath(dir));
    assert.ok(err.message.includes('state.json.lock'));
    return true;
  });
});

test('11 a stale lock is taken over', async () => {
  const dir = tempDir();
  writeLock(dir, 'dead', 1000);
  assert.equal(await new FileLock(dir, quick).withLock(async () => 'ok'), 'ok');
  assert.deepEqual(leftovers(dir), []);
});

test('12 release does not delete a lock that holds another token', async () => {
  const dir = tempDir();
  await new FileLock(dir, quick).withLock(async () => {
    fs.writeFileSync(lockPath(dir), content('someone-else'));
  });
  assert.ok(fs.existsSync(lockPath(dir)));
  assert.equal(JSON.parse(fs.readFileSync(lockPath(dir), 'utf8')).token, 'someone-else');
});

test('13 a lock replaced during takeover survives', async () => {
  const dir = tempDir();
  writeLock(dir, 'dead', 1000);
  const live = content('live-owner');
  const hooks = {
    afterStaleDetected: () => {
      fs.rmSync(lockPath(dir));
      fs.writeFileSync(lockPath(dir), live);
    },
  };
  await assert.rejects(
    new FileLock(dir, { ...quick, staleMs: 1000, hooks }).withLock(async () => 1),
    (err: any) => err.code === 'LOCK_TIMEOUT',
  );
  assert.equal(fs.readFileSync(lockPath(dir), 'utf8'), live);
});

test('14 two simultaneous takeovers never overlap', async () => {
  const dir = tempDir();
  writeLock(dir, 'dead', 1000);
  let inside = false;
  let overlaps = 0;
  const run = () =>
    new FileLock(dir, { ...quick, timeoutMs: 2000, staleMs: 100 }).withLock(async () => {
      if (inside) overlaps++;
      inside = true;
      await sleep(20);
      inside = false;
    });
  await Promise.all([run(), run()]);
  assert.equal(overlaps, 0);
  assert.deepEqual(leftovers(dir), []);
});

test('15a a stale guard file does not block a takeover', async () => {
  const dir = tempDir();
  writeLock(dir, 'dead', 1000);
  fs.writeFileSync(guardPath(dir), 'crashed');
  const t = new Date(Date.now() - 1000);
  fs.utimesSync(guardPath(dir), t, t);
  assert.equal(await new FileLock(dir, quick).withLock(async () => 'ok'), 'ok');
  assert.deepEqual(leftovers(dir), []);
});

test('15b a fresh guard file makes a takeover wait and time out naming the guard', async () => {
  const dir = tempDir();
  writeLock(dir, 'dead', 1000);
  fs.writeFileSync(guardPath(dir), 'busy');
  await assert.rejects(
    new FileLock(dir, { ...quick, guardStaleMs: 5000 }).withLock(async () => 1),
    (err: any) => {
      assert.equal(err.code, 'LOCK_TIMEOUT');
      assert.equal(err.path, guardPath(dir));
      assert.ok(err.message.includes('state.json.lock.guard'));
      return true;
    },
  );
});

test('17 release retries a delete that fails with EPERM', async () => {
  const dir = tempDir();
  const real = fsp.unlink.bind(fsp);
  let failures = 0;
  const stub = mock.method(fsp, 'unlink', async (p: any) => {
    if (failures < 2) {
      failures++;
      throw Object.assign(new Error('EPERM'), { code: 'EPERM' });
    }
    return real(p);
  });
  try {
    await new FileLock(dir, quick).withLock(async () => 1);
  } finally {
    stub.mock.restore();
  }
  assert.equal(failures, 2);
  assert.deepEqual(leftovers(dir), []);
});

// Windows can briefly refuse to open the lock file (EPERM) while the previous owner's delete is still finishing.
function failOpenWith(code: string, times: number) {
  const real = fsp.open.bind(fsp);
  let left = times;
  const spy = mock.method(fsp, 'open', ((...args: Parameters<typeof fsp.open>) => {
    if (left > 0 && String(args[0]).endsWith('state.json.lock')) {
      left--;
      return Promise.reject(Object.assign(new Error(`${code}: simulated`), { code }));
    }
    return real(...args);
  }) as typeof fsp.open);
  return spy;
}

for (const code of ['EPERM', 'EBUSY', 'EACCES']) {
  test(`${code} while opening the lock is retried and then succeeds`, async () => {
    const dir = tempDir();
    const spy = failOpenWith(code, 3);
    try {
      const result = await new FileLock(dir, quick).withLock(async () => 'ok');
      assert.equal(result, 'ok');
      assert.deepEqual(leftovers(dir), []);
    } finally {
      spy.mock.restore();
    }
  });
}

test('EPERM that never clears ends in LOCK_TIMEOUT, not a hang or a raw error', async () => {
  const dir = tempDir();
  const spy = failOpenWith('EPERM', Infinity);
  try {
    const started = Date.now();
    await assert.rejects(new FileLock(dir, quick).withLock(async () => 'never'), { code: 'LOCK_TIMEOUT' });
    assert.ok(Date.now() - started < 2000);
  } finally {
    spy.mock.restore();
  }
});

test('an unrelated open error (ENOSPC) is still thrown at once', async () => {
  const dir = tempDir();
  const spy = failOpenWith('ENOSPC', 1);
  try {
    await assert.rejects(new FileLock(dir, quick).withLock(async () => 'never'), { code: 'ENOSPC' });
  } finally {
    spy.mock.restore();
  }
});
