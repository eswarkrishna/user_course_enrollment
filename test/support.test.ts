import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeTempData } from './helpers/tempData.ts';
import { createEnrollmentService } from '../src/composition.ts';
import { FileConfigSource } from '../src/store/FileConfigSource.ts';
import { FileLock } from '../src/store/FileLock.ts';
import { FileStateRepository } from '../src/store/FileStateRepository.ts';

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function cli(dir: string, ...args: string[]) {
  const res = spawnSync(process.execPath, ['src/cli.ts', ...args], {
    cwd: repoRoot,
    env: { ...process.env, ENROLLMENT_DATA_DIR: dir },
    encoding: 'utf8',
  });
  return { status: res.status, stdout: res.stdout };
}
const json = (stdout: string) => JSON.parse(stdout.trim());

test('1 --help and -h print plain-text usage and exit 0', () => {
  for (const flag of ['--help', '-h']) {
    const r = cli(makeTempData(), flag);
    assert.equal(r.status, 0, flag);
    for (const word of ['enroll', 'drop', 'status', 'ENROLLMENT_DATA_DIR']) assert.ok(r.stdout.includes(word), `${flag} lacks ${word}`);
    assert.ok(/node src\/cli\.ts enroll \S+/.test(r.stdout), 'no example');
    assert.throws(() => JSON.parse(r.stdout), 'help output must not be JSON');
  }
});

test('1b no arguments and unknown commands are JSON INVALID_REQUEST that mention --help', () => {
  for (const args of [[], ['bogus'], ['enroll']]) {
    const r = cli(makeTempData(), ...args);
    const out = json(r.stdout);
    assert.equal(r.status, 1);
    assert.equal(out.code, 'INVALID_REQUEST');
    assert.ok(out.message.includes('--help'), `message for "${args.join(' ')}" lacks --help`);
  }
});

test('2d results use the friendly messages', () => {
  const dir = makeTempData();
  assert.equal(json(cli(dir, 'enroll', 'alice').stdout).message, 'alice is enrolled.');
  assert.equal(json(cli(dir, 'enroll', 'alice').stdout).message, 'alice is already enrolled. Nothing changed.');
  assert.equal(json(cli(dir, 'enroll', 'bob').stdout).message, 'bob is enrolled.');
  assert.equal(json(cli(dir, 'enroll', 'carol').stdout).message, 'The course is full. carol is on the waitlist at position 1.');
  assert.equal(json(cli(dir, 'enroll', 'carol').stdout).message, 'carol is already on the waitlist. Nothing changed.');
  assert.equal(
    json(cli(dir, 'enroll', 'erin').stdout).message,
    'erin has not completed the required course(s): CS101. Not enrolled and not waitlisted.',
  );
  assert.equal(json(cli(dir, 'enroll', 'zed').stdout).message, 'No learner with ID zed was found in learners.json. Check the spelling.');
  assert.equal(json(cli(dir, 'status').stdout).message, 'CS201: 2 of 2 seats taken, 1 on the waitlist.');
  assert.equal(json(cli(dir, 'drop', 'alice').stdout).message, 'alice has dropped. carol was promoted from the waitlist.');
  assert.equal(
    json(cli(dir, 'drop', 'alice').stdout).message,
    'alice is not currently enrolled, so there is nothing to drop. Nothing changed.',
  );
  assert.equal(
    json(cli(dir, 'enroll', 'a b').stdout).message,
    'Learner ID must be letters, digits, - or _ (for example: alice). Run with --help for usage.',
  );
});

test('3 STATE_CORRUPT results name the file in the message and carry a reason field', () => {
  const dir = makeTempData();
  fs.writeFileSync(path.join(dir, 'state.json'), '{not json');
  const r = cli(dir, 'status');
  const out = json(r.stdout);
  assert.equal(out.code, 'STATE_CORRUPT');
  assert.ok(out.message.includes(path.join(dir, 'state.json')));
  assert.ok(out.message.includes('It has not been changed'));
  assert.ok(typeof out.reason === 'string' && out.reason.length > 0);
});

test('3b LOCK_TIMEOUT results name the lock file in the message', async () => {
  const dir = makeTempData();
  fs.writeFileSync(path.join(dir, 'state.json.lock'), '{"token":"other"}');
  const service = createEnrollmentService({
    config: new FileConfigSource(dir),
    state: new FileStateRepository(dir),
    lock: new FileLock(dir, { timeoutMs: 200, retryMs: 10, staleMs: 60000 }),
    clock: { now: () => '2026-01-01T00:00:00.000Z' },
  });
  const result = await service.status();
  assert.equal(result.code, 'LOCK_TIMEOUT');
  assert.ok((result.message as string).includes(path.join(dir, 'state.json.lock')));
  assert.ok((result.message as string).startsWith('Another operation is using the data'));
});

test('3c a service error that is not a result code becomes INTERNAL_ERROR with the friendly message', () => {
  const dir = makeTempData();
  fs.rmSync(path.join(dir, 'learners.json'));
  const out = json(cli(dir, 'enroll', 'alice').stdout);
  assert.equal(out.code, 'INTERNAL_ERROR');
  assert.ok(out.message.startsWith('Something unexpected went wrong: '));
  assert.ok(out.message.endsWith('Please send this output to the developer.'));
});
