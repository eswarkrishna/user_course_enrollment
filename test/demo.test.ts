import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeTempData } from './helpers/tempData.ts';
import { repoRoot, script } from './helpers/script.ts';

test('4 demo runs 12 steps, ends with the finish line and never touches data/', () => {
  const stateFile = path.join(repoRoot, 'data', 'state.json');
  const existedBefore = fs.existsSync(stateFile);
  const r = script('demo');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (let n = 1; n <= 12; n++) assert.ok(r.stdout.includes(`Step ${n}: `), `step ${n} missing`);
  assert.ok(r.stdout.includes('  -> ENROLLED: alice is enrolled.'));
  assert.ok(r.stdout.includes('  -> PREREQUISITE_NOT_MET: erin has not completed'));
  assert.ok(r.stdout.includes('Removed from the waitlist because prerequisites are no longer met: dave.'));
  assert.ok(r.stdout.trimEnd().endsWith('Demo finished: all 12 steps behaved as expected.'));
  assert.equal(fs.existsSync(stateFile), existedBefore, 'demo must not create or change data/state.json');
});

test('4b demo reports the failing step, expected and actual code, and exits 1', () => {
  const seed = makeTempData();
  fs.writeFileSync(path.join(seed, 'offering.json'), JSON.stringify({ courseId: 'CS201', capacity: 1, prerequisites: ['CS101'] }));
  const r = script('demo', { DEMO_SEED_DIR: seed });
  assert.equal(r.status, 1);
  assert.ok(/Step 3 did not behave as expected/.test(r.stdout + r.stderr));
  assert.ok((r.stdout + r.stderr).includes('expected ENROLLED'));
  assert.ok((r.stdout + r.stderr).includes('got WAITLISTED'));
  assert.ok(!r.stdout.includes('Demo finished'));
});
