// Self-checking walkthrough: runs 12 steps through the real CLI on a temporary copy of the seed data.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const seedDir = process.env.DEMO_SEED_DIR || path.join(repoRoot, 'data');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'enroll-demo-'));
for (const file of ['offering.json', 'learners.json']) fs.copyFileSync(path.join(seedDir, file), path.join(dir, file));

type Json = { code: string; message: string; [detail: string]: any };

function cli(...args: string[]): Json {
  const res = spawnSync(process.execPath, ['src/cli.ts', ...args], {
    cwd: repoRoot,
    env: { ...process.env, ENROLLMENT_DATA_DIR: dir },
    encoding: 'utf8',
  });
  return JSON.parse(res.stdout.trim());
}

interface Step {
  title: string;
  run: () => Json | null;
  expect?: string;
  check?: (r: Json) => string | null; // returns a problem description, or null when fine
}

const steps: Step[] = [
  { title: 'status (nothing enrolled yet)', run: () => cli('status'), expect: 'STATUS',
    check: (r) => (r.enrolled.length === 0 && r.waitlist.length === 0 ? null : 'expected empty lists') },
  { title: 'enroll alice', run: () => cli('enroll', 'alice'), expect: 'ENROLLED' },
  { title: 'enroll bob (the last seat)', run: () => cli('enroll', 'bob'), expect: 'ENROLLED' },
  { title: 'enroll carol (course is full)', run: () => cli('enroll', 'carol'), expect: 'WAITLISTED',
    check: (r) => (r.position === 1 ? null : `expected waitlist position 1, got ${r.position}`) },
  { title: 'enroll dave (course is full)', run: () => cli('enroll', 'dave'), expect: 'WAITLISTED',
    check: (r) => (r.position === 2 ? null : `expected waitlist position 2, got ${r.position}`) },
  { title: 'enroll erin (missing the prerequisite)', run: () => cli('enroll', 'erin'), expect: 'PREREQUISITE_NOT_MET' },
  { title: 'enroll alice again (duplicate request)', run: () => cli('enroll', 'alice'), expect: 'ALREADY_ENROLLED' },
  { title: 'drop alice (carol should be promoted)', run: () => cli('drop', 'alice'), expect: 'DROPPED',
    check: (r) => (r.promoted === 'carol' ? null : `expected carol to be promoted, got ${r.promoted}`) },
  { title: 'drop alice again (repeated drop)', run: () => cli('drop', 'alice'), expect: 'NOT_ENROLLED' },
  {
    title: "simulating a records change: dave's completed courses are cleared",
    run: () => {
      const file = path.join(dir, 'learners.json');
      const learners = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const l of learners) if (l.learnerId === 'dave') l.completedCourses = [];
      fs.writeFileSync(file, JSON.stringify(learners, null, 2));
      return null;
    },
  },
  { title: 'drop bob (dave is first in line but no longer eligible)', run: () => cli('drop', 'bob'), expect: 'DROPPED',
    check: (r) =>
      r.promoted === null && r.removedIneligible?.[0] === 'dave'
        ? null
        : `expected nobody promoted and dave removed, got promoted=${r.promoted} removed=${JSON.stringify(r.removedIneligible)}`,
  },
  { title: 'status (only carol enrolled, waitlist empty)', run: () => cli('status'), expect: 'STATUS',
    check: (r) =>
      JSON.stringify(r.enrolled) === '["carol"]' && r.waitlist.length === 0
        ? null
        : `expected only carol enrolled and an empty waitlist, got enrolled=${JSON.stringify(r.enrolled)} waitlist=${JSON.stringify(r.waitlist)}`,
  },
];

let failed = false;
try {
  for (const [i, step] of steps.entries()) {
    const n = i + 1;
    console.log(`Step ${n}: ${step.title}`);
    const result = step.run();
    if (result === null) continue;
    console.log(`  -> ${result.code}: ${result.message}`);
    const problem = result.code !== step.expect ? `expected ${step.expect}, got ${result.code}` : step.check?.(result) ?? null;
    if (problem) {
      console.log(`Step ${n} did not behave as expected: ${problem}`);
      failed = true;
      break;
    }
  }
  if (!failed) console.log(`Demo finished: all ${steps.length} steps behaved as expected.`);
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
process.exitCode = failed ? 1 : 0;
