import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeTempData } from './helpers/tempData.ts';
import { script } from './helpers/script.ts';

const reset = (dir: string, ...args: string[]) => script('reset', { ENROLLMENT_DATA_DIR: dir }, ...args);
const setAge = (file: string, ageMs: number) => {
  const t = new Date(Date.now() - ageMs);
  fs.utimesSync(file, t, t);
};

function withFiles(): { dir: string; state: string; lock: string; guard: string } {
  const dir = makeTempData();
  const state = path.join(dir, 'state.json');
  const lock = path.join(dir, 'state.json.lock');
  const guard = path.join(dir, 'state.json.lock.guard');
  fs.writeFileSync(state, JSON.stringify({ enrolled: [], waitlist: [], nextSeq: 1 }));
  fs.writeFileSync(lock, '{"token":"old"}');
  setAge(lock, 60_000);
  fs.writeFileSync(guard, 'old');
  setAge(guard, 20_000);
  return { dir, state, lock, guard };
}

test('6a without --yes nothing is deleted and the output says what would be', () => {
  const { dir, state, lock, guard } = withFiles();
  const r = reset(dir);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const f of [state, lock, guard]) assert.ok(fs.existsSync(f), `${f} must still exist`);
  for (const name of ['state.json', 'state.json.lock', 'state.json.lock.guard']) assert.ok(r.stdout.includes(name), `output lacks ${name}`);
  assert.ok(r.stdout.includes('--yes'));
  assert.ok(/nothing was deleted/i.test(r.stdout));
});

test('6b with --yes the state, lock and guard files are removed and the seed files stay', () => {
  const { dir, state, lock, guard } = withFiles();
  const r = reset(dir, '--yes');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const f of [state, lock, guard]) assert.ok(!fs.existsSync(f), `${f} must be gone`);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['learners.json', 'offering.json']);
  assert.ok(r.stdout.includes('Reset done'));
});

test('6c a fresh lock file makes reset refuse, exit 1, and remove nothing', () => {
  const { dir, state, lock, guard } = withFiles();
  fs.writeFileSync(lock, '{"token":"fresh"}');
  for (const args of [['--yes'], []]) {
    const r = reset(dir, ...args);
    if (args.length > 0) {
      assert.equal(r.status, 1, r.stdout);
      assert.ok(/another command may be running/i.test(r.stdout + r.stderr));
    }
    for (const f of [state, lock, guard]) assert.ok(fs.existsSync(f), `${f} must still exist`);
  }
});

test('6d a fresh guard file makes reset refuse, exit 1, and remove nothing', () => {
  const { dir, state, lock, guard } = withFiles();
  fs.writeFileSync(guard, 'fresh');
  const r = reset(dir, '--yes');
  assert.equal(r.status, 1, r.stdout);
  assert.ok(/another command may be running/i.test(r.stdout + r.stderr));
  for (const f of [state, lock, guard]) assert.ok(fs.existsSync(f), `${f} must still exist`);
});

test('6e with nothing to reset it says so and exits 0', () => {
  const dir = makeTempData();
  for (const args of [[], ['--yes']]) {
    const r = reset(dir, ...args);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(r.stdout.includes('Nothing to reset.'));
  }
  assert.deepEqual(fs.readdirSync(dir).sort(), ['learners.json', 'offering.json']);
});

test('6f only the state file is removed when it is the only one present', () => {
  const dir = makeTempData();
  const state = path.join(dir, 'state.json');
  fs.writeFileSync(state, '{not even json}');
  const r = reset(dir, '--yes');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(!fs.existsSync(state), 'a corrupt state file is exactly what reset is for');
});

test('6g an unknown option is rejected and nothing is deleted', () => {
  const { dir, state } = withFiles();
  const r = reset(dir, '--force');
  assert.equal(r.status, 1);
  assert.ok(fs.existsSync(state));
});
