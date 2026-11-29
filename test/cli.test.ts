import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeTempData } from './helpers/tempData.ts';

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

interface CliRun {
  status: number | null;
  stdout: string;
  json: any;
}

// Runs the CLI in a real process. Every run must print exactly one JSON line (test 9).
function run(dir: string, ...args: string[]): CliRun {
  const res = spawnSync(process.execPath, ['src/cli.ts', ...args], {
    cwd: repoRoot,
    env: { ...process.env, ENROLLMENT_DATA_DIR: dir },
    encoding: 'utf8',
  });
  const lines = res.stdout.split('\n').filter((l) => l.length > 0);
  assert.equal(lines.length, 1, `expected one stdout line, got: ${JSON.stringify(res.stdout)} (stderr: ${res.stderr})`);
  assert.ok(res.stdout.endsWith('\n'));
  return { status: res.status, stdout: res.stdout, json: JSON.parse(lines[0]) };
}

test('1 status on a fresh dir', () => {
  const r = run(makeTempData(), 'status');
  assert.equal(r.status, 0);
  assert.equal(r.json.code, 'STATUS');
  assert.deepEqual(r.json.enrolled, []);
  assert.deepEqual(r.json.waitlist, []);
});

test('2 to 5 enroll, persist, drop and promote across separate processes', () => {
  const dir = makeTempData();
  const a = run(dir, 'enroll', 'alice');
  const b = run(dir, 'enroll', 'bob');
  const c = run(dir, 'enroll', 'carol');
  assert.deepEqual([a.json.code, b.json.code, c.json.code], ['ENROLLED', 'ENROLLED', 'WAITLISTED']);
  assert.deepEqual([a.status, b.status, c.status], [0, 0, 0]);
  assert.equal(c.json.position, 1);

  const s = run(dir, 'status');
  assert.deepEqual(s.json.enrolled, ['alice', 'bob']);
  assert.deepEqual(s.json.waitlist, ['carol']);

  const d = run(dir, 'drop', 'alice');
  assert.equal(d.status, 0);
  assert.equal(d.json.code, 'DROPPED');
  assert.equal(d.json.promoted, 'carol');

  const again = run(dir, 'drop', 'alice');
  assert.equal(again.status, 1);
  assert.equal(again.json.code, 'NOT_ENROLLED');
});

test('6 an ineligible learner is rejected', () => {
  const r = run(makeTempData(), 'enroll', 'erin');
  assert.equal(r.status, 1);
  assert.equal(r.json.code, 'PREREQUISITE_NOT_MET');
});

test('7 missing learner ID and unknown command are INVALID_REQUEST with a usage hint', () => {
  const dir = makeTempData();
  for (const args of [['enroll'], ['drop'], ['bogus'], []]) {
    const r = run(dir, ...args);
    assert.equal(r.status, 1, `args: ${args.join(' ')}`);
    assert.equal(r.json.ok, false);
    assert.equal(r.json.code, 'INVALID_REQUEST');
    assert.ok(/enroll|drop|status/.test(r.json.message));
  }
});

test('8 a corrupt state file gives STATE_CORRUPT and stays unchanged', () => {
  const dir = makeTempData();
  const file = path.join(dir, 'state.json');
  fs.writeFileSync(file, '{not json');
  const r = run(dir, 'status');
  assert.equal(r.status, 1);
  assert.equal(r.json.code, 'STATE_CORRUPT');
  assert.equal(fs.readFileSync(file, 'utf8'), '{not json');
});

test('10 a missing learner file is INTERNAL_ERROR, not a crash dump', () => {
  const dir = makeTempData();
  fs.rmSync(path.join(dir, 'learners.json'));
  const r = run(dir, 'enroll', 'alice');
  assert.equal(r.status, 1);
  assert.equal(r.json.ok, false);
  assert.equal(r.json.code, 'INTERNAL_ERROR');
});

test('11 an unknown learner is UNKNOWN_LEARNER', () => {
  const r = run(makeTempData(), 'enroll', 'nobody');
  assert.equal(r.status, 1);
  assert.equal(r.json.code, 'UNKNOWN_LEARNER');
});

test('12 no lock or temp files are left behind', () => {
  const dir = makeTempData();
  run(dir, 'enroll', 'alice');
  run(dir, 'drop', 'alice');
  assert.deepEqual(fs.readdirSync(dir).filter((f) => f.includes('.lock') || f.endsWith('.tmp')), []);
});
