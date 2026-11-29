// Guarded reset of the enrollment data: removes state.json and the lock and guard files.
// Without --yes it only shows what it would delete. It never touches offering.json or learners.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = process.env.ENROLLMENT_DATA_DIR || path.join(repoRoot, 'data');
const LOCK_STALE_MS = 30_000;
const GUARD_STALE_MS = 5_000;

const args = process.argv.slice(2);
const unknown = args.filter((a) => a !== '--yes');
if (unknown.length > 0) {
  console.log(`Unknown option: ${unknown.join(' ')}. The only option is --yes. Nothing was deleted.`);
  process.exit(1);
}
const confirmed = args.includes('--yes');

const targets = [
  { name: 'state.json', staleMs: null },
  { name: 'state.json.lock', staleMs: LOCK_STALE_MS },
  { name: 'state.json.lock.guard', staleMs: GUARD_STALE_MS },
];

const present = targets
  .map((t) => ({ ...t, file: path.join(dataDir, t.name) }))
  .map((t) => ({ ...t, age: ageOf(t.file) }))
  .filter((t) => t.age !== null);

function ageOf(file: string): number | null {
  try {
    return Date.now() - fs.statSync(file).mtimeMs;
  } catch {
    return null;
  }
}

if (present.length === 0) {
  console.log('Nothing to reset.');
  process.exit(0);
}

console.log(`${confirmed ? 'Resetting' : 'Would delete'} these files in ${dataDir}:`);
for (const t of present) console.log(`  ${t.name}`);

const busy = present.filter((t) => t.staleMs !== null && (t.age as number) <= t.staleMs);
if (!confirmed) {
  console.log('Nothing was deleted. This erases all enrollments and the waitlist. To go ahead, run: npm run reset -- --yes');
  process.exit(0);
}
if (busy.length > 0) {
  console.log(`Refusing to reset: ${busy.map((t) => t.name).join(' and ')} is recent, so another command may be running. Wait a minute and try again. Nothing was deleted.`);
  process.exit(1);
}

for (const t of present) fs.rmSync(t.file, { force: true });
console.log('Reset done. All enrollments and the waitlist are erased; the course and learner files are unchanged.');
