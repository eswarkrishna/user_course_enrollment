import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeTempData } from './helpers/tempData.ts';
import { script } from './helpers/script.ts';

const smoke = (dir: string) => script('smoke', { ENROLLMENT_DATA_DIR: dir });
const lines = (out: string) => out.split('\n');
const setAge = (file: string, ageMs: number) => {
  const t = new Date(Date.now() - ageMs);
  fs.utimesSync(file, t, t);
};

test('5a smoke passes on a good setup and prints one status per check', () => {
  const r = smoke(makeTempData());
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(r.stdout.trimEnd().endsWith('All checks passed.'));
  const checks = lines(r.stdout).filter((l) => /^(PASS|WARN|FAIL) /.test(l));
  assert.equal(checks.length, 7);
  assert.ok(checks.every((l) => l.startsWith('PASS ')), checks.join('\n'));
  assert.ok(checks.some((l) => l.includes('no state yet')));
});

test('5a2 smoke passes with the default data folder of the project', () => {
  const res = script('smoke', { ENROLLMENT_DATA_DIR: '' });
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.ok(res.stdout.includes('All checks passed.'));
});

test('5b a missing learners.json fails with a fix hint and exits 1', () => {
  const dir = makeTempData();
  fs.rmSync(path.join(dir, 'learners.json'));
  const r = smoke(dir);
  assert.equal(r.status, 1);
  const fail = lines(r.stdout).find((l) => l.startsWith('FAIL ') && l.includes('learners.json'));
  assert.ok(fail, r.stdout);
  assert.ok(/Fix: /.test(r.stdout), 'a FAIL needs a fix hint');
  assert.ok(/\d+ check\(s\) failed\./.test(r.stdout));
});

test('5c an invalid state.json is a WARN, not a failure, and is left unchanged', () => {
  const dir = makeTempData();
  const file = path.join(dir, 'state.json');
  const bad = JSON.stringify({
    enrolled: [{ learnerId: 'alice', enrolledAt: 'x' }, { learnerId: 'alice', enrolledAt: 'x' }],
    waitlist: [],
    nextSeq: 1,
  });
  fs.writeFileSync(file, bad);
  const r = smoke(dir);
  assert.equal(r.status, 0, r.stdout);
  const warn = lines(r.stdout).find((l) => l.startsWith('WARN ') && l.includes('state.json'));
  assert.ok(warn, r.stdout);
  assert.ok(r.stdout.includes('STATE_CORRUPT'));
  assert.equal(fs.readFileSync(file, 'utf8'), bad);
});

test('5d a valid state.json passes', () => {
  const dir = makeTempData();
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ enrolled: [{ learnerId: 'alice', enrolledAt: 'x' }], waitlist: [], nextSeq: 1 }));
  const r = smoke(dir);
  assert.equal(r.status, 0, r.stdout);
  assert.ok(lines(r.stdout).some((l) => l.startsWith('PASS ') && l.includes('state.json') && !l.includes('no state yet')));
});

test('5e a lock file older than 30 seconds and a guard file older than 5 seconds are WARNs and are not removed', () => {
  const dir = makeTempData();
  const lock = path.join(dir, 'state.json.lock');
  const guard = path.join(dir, 'state.json.lock.guard');
  fs.writeFileSync(lock, '{"token":"old"}');
  setAge(lock, 40_000);
  let r = smoke(dir);
  assert.equal(r.status, 0, r.stdout);
  assert.ok(lines(r.stdout).some((l) => l.startsWith('WARN ') && l.includes('state.json.lock') && l.includes('stale')), r.stdout);
  assert.ok(fs.existsSync(lock), 'smoke must not delete the lock file');

  fs.rmSync(lock);
  fs.writeFileSync(guard, 'old');
  setAge(guard, 10_000);
  r = smoke(dir);
  assert.equal(r.status, 0, r.stdout);
  assert.ok(lines(r.stdout).some((l) => l.startsWith('WARN ') && l.includes('guard') && l.includes('stale')), r.stdout);
  assert.ok(fs.existsSync(guard), 'smoke must not delete the guard file');
});

test('5f a recent lock file is not a warning', () => {
  const dir = makeTempData();
  fs.writeFileSync(path.join(dir, 'state.json.lock'), '{"token":"new"}');
  const r = smoke(dir);
  assert.equal(r.status, 0, r.stdout);
  assert.ok(!lines(r.stdout).some((l) => l.startsWith('WARN ')), r.stdout);
});

test('5g smoke never changes the real state', () => {
  const dir = makeTempData();
  const file = path.join(dir, 'state.json');
  const content = JSON.stringify({ enrolled: [{ learnerId: 'bob', enrolledAt: 'x' }], waitlist: [], nextSeq: 1 });
  fs.writeFileSync(file, content);
  smoke(dir);
  assert.equal(fs.readFileSync(file, 'utf8'), content);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['learners.json', 'offering.json', 'state.json']);
});
