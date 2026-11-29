// Install health check. Prints one PASS, WARN or FAIL line per check and never changes the real data.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { FileConfigSource } from '../src/store/FileConfigSource.ts';
import { FileStateRepository } from '../src/store/FileStateRepository.ts';

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = process.env.ENROLLMENT_DATA_DIR || path.join(repoRoot, 'data');
const LOCK_STALE_MS = 30_000;
const GUARD_STALE_MS = 5_000;

type Status = 'PASS' | 'WARN' | 'FAIL';
let failures = 0;

function report(status: Status, text: string, hint?: string): void {
  console.log(`${status} ${text}`);
  if (status !== 'PASS' && hint) console.log(`     ${status === 'FAIL' ? 'Fix' : 'Note'}: ${hint}`);
  if (status === 'FAIL') failures++;
}

const message = (err: unknown): string => (err instanceof Error ? err.message : String(err));

// 1. Node version
const [major, minor] = process.versions.node.split('.').map(Number);
if (major > 22 || (major === 22 && minor >= 18)) report('PASS', `Node version ${process.version} (22.18 or newer needed)`);
else report('FAIL', `Node version ${process.version} is too old`, 'install Node 22.18 or newer (the current 22 LTS) from nodejs.org, then run this check again.');

// 2. Seed files
let seedOk = false;
try {
  const config = new FileConfigSource(dataDir);
  const offering = await config.loadOffering();
  const learners = await config.loadLearners();
  seedOk = true;
  report('PASS', `offering.json and learners.json are valid (${offering.courseId}, ${learners.length} learners) in ${dataDir}`);
} catch (err) {
  report('FAIL', `offering.json or learners.json is missing or invalid in ${dataDir}: ${message(err)}`,
    'restore both files from the repository (the data folder), then run this check again.');
}

// 3. Writable
try {
  const probe = path.join(dataDir, `.smoke-${process.pid}.tmp`);
  fs.writeFileSync(probe, 'ok');
  fs.rmSync(probe);
  report('PASS', `data folder is writable: ${dataDir}`);
} catch (err) {
  report('FAIL', `data folder is not writable: ${message(err)}`, 'check the folder permissions, or set ENROLLMENT_DATA_DIR to a folder you can write to.');
}

// 4 and 5. The real CLI on a temporary copy of the seed files
function runCli(dir: string, ...args: string[]): { code: string } {
  const res = spawnSync(process.execPath, ['src/cli.ts', ...args], {
    cwd: repoRoot,
    env: { ...process.env, ENROLLMENT_DATA_DIR: dir },
    encoding: 'utf8',
  });
  try {
    return JSON.parse(res.stdout.trim());
  } catch {
    return { code: `no JSON output (${(res.stderr || '').trim().split('\n')[0]})` };
  }
}

if (seedOk) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'enroll-smoke-'));
  try {
    for (const file of ['offering.json', 'learners.json']) fs.copyFileSync(path.join(dataDir, file), path.join(temp, file));
    const status = runCli(temp, 'status');
    if (status.code === 'STATUS') report('PASS', 'CLI status works on a temporary copy');
    else report('FAIL', `CLI status returned ${status.code} instead of STATUS`, 'run "node src/cli.ts status" yourself and send the output to the developer.');
    const enrolled = runCli(temp, 'enroll', 'alice');
    const dropped = runCli(temp, 'drop', 'alice');
    if (enrolled.code === 'ENROLLED' && dropped.code === 'DROPPED') report('PASS', 'enroll then drop of alice works on a temporary copy');
    else report('FAIL', `enroll then drop of alice returned ${enrolled.code} then ${dropped.code}`,
      'check that learners.json still contains alice with CS101 completed (restore it from the repository).');
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
} else {
  report('FAIL', 'CLI checks skipped because the seed files are not valid', 'fix the check above first.');
  report('FAIL', 'enroll and drop check skipped because the seed files are not valid', 'fix the check above first.');
}

// 6. Existing state file (read only)
const stateFile = path.join(dataDir, 'state.json');
if (!fs.existsSync(stateFile)) {
  report('PASS', 'state.json: no state yet (it is created by the first enrollment)');
} else {
  try {
    await new FileStateRepository(dataDir).loadState();
    report('PASS', 'state.json is valid');
  } catch (err) {
    const code = (err as { code?: string }).code;
    const reason = (err as { reason?: string }).reason;
    if (code === 'STATE_CORRUPT') {
      report('WARN', `state.json is not valid (STATE_CORRUPT: ${reason})`,
        'do not edit or delete it. Copy it somewhere safe and ask the developer (see the runbook, STATE_CORRUPT).');
    } else {
      report('WARN', `state.json could not be checked: ${message(err)}`, 'fix the seed file problem above first.');
    }
  }
}

// 7. Stale lock and guard files (read only; the next operation clears them)
const ageOf = (file: string): number | null => {
  try {
    return Date.now() - fs.statSync(file).mtimeMs;
  } catch {
    return null;
  }
};
const lockAge = ageOf(path.join(dataDir, 'state.json.lock'));
const guardAge = ageOf(path.join(dataDir, 'state.json.lock.guard'));
const staleNotes: string[] = [];
if (lockAge !== null && lockAge > LOCK_STALE_MS) staleNotes.push(`state.json.lock is stale (${Math.round(lockAge / 1000)} seconds old)`);
if (guardAge !== null && guardAge > GUARD_STALE_MS) staleNotes.push(`state.json.lock.guard is stale (${Math.round(guardAge / 1000)} seconds old)`);
if (staleNotes.length > 0) report('WARN', staleNotes.join('; '), 'the next enroll, drop or status will clear it on its own. Nothing to do unless it keeps coming back.');
else report('PASS', 'no stale lock or guard files');

console.log(failures === 0 ? 'All checks passed.' : `${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
