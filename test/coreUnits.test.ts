import test from 'node:test';
import assert from 'node:assert/strict';
import { LearnerIdValidator } from '../src/core/LearnerIdValidator.ts';
import { PrerequisiteEligibilityPolicy } from '../src/core/PrerequisiteEligibilityPolicy.ts';
import { Roster } from '../src/core/Roster.ts';
import { WaitlistPromoter } from '../src/core/WaitlistPromoter.ts';
import type { Learner, Offering } from '../src/core/types.ts';

const offering: Offering = { courseId: 'CS201', capacity: 2, prerequisites: ['CS101'] };
const learner = (learnerId: string, completedCourses: string[]): Learner => ({ learnerId, completedCourses });
const AT = '2026-01-01T00:00:00.000Z';

test('LearnerIdValidator accepts letters, digits, - and _, rejects everything else', () => {
  const v = new LearnerIdValidator();
  for (const ok of ['alice', 'A1', 'a_b-c']) assert.equal(v.isValid(ok), true, ok);
  for (const bad of ['', 'a b', 'a/b', undefined, null, 42, {}]) assert.equal(v.isValid(bad), false, String(bad));
});

test('PrerequisiteEligibilityPolicy needs every prerequisite and an existing learner', () => {
  const p = new PrerequisiteEligibilityPolicy();
  assert.equal(p.isEligible(learner('a', ['CS101', 'X']), offering), true);
  assert.equal(p.isEligible(learner('a', []), offering), false);
  assert.equal(p.isEligible(undefined, offering), false);
  assert.equal(p.isEligible(learner('a', ['CS101']), { ...offering, prerequisites: ['CS101', 'MATH101'] }), false);
  assert.equal(p.isEligible(learner('a', []), { ...offering, prerequisites: [] }), true);
});

test('Roster tracks seats, assigns waitlist positions and seq, and removes entries', () => {
  const r = new Roster({ enrolled: [], waitlist: [], nextSeq: 1 });
  assert.equal(r.seatsFree(2), 2);
  r.addEnrolled('a', AT);
  assert.equal(r.isEnrolled('a'), true);
  assert.equal(r.seatsFree(2), 1);
  assert.equal(r.addWaitlisted('b', AT), 1);
  assert.equal(r.addWaitlisted('c', AT), 2);
  assert.equal(r.isWaitlisted('c'), true);
  assert.deepEqual(r.toState().waitlist.map((w) => w.seq), [1, 2]);
  assert.equal(r.toState().nextSeq, 3);
  assert.equal(r.removeEnrolled('a'), true);
  assert.equal(r.removeEnrolled('a'), false);
  assert.equal(r.takeWaitlistHead()?.learnerId, 'b');
  assert.equal(r.takeWaitlistHead()?.learnerId, 'c');
  assert.equal(r.takeWaitlistHead(), undefined);
});

test('Roster refuses duplicates', () => {
  const r = new Roster({ enrolled: [], waitlist: [], nextSeq: 1 });
  r.addEnrolled('a', AT);
  assert.throws(() => r.addEnrolled('a', AT));
  assert.throws(() => r.addWaitlisted('a', AT));
  r.addWaitlisted('b', AT);
  assert.throws(() => r.addWaitlisted('b', AT));
  assert.throws(() => r.addEnrolled('b', AT));
});

test('WaitlistPromoter promotes the head, removes ineligible heads, and stops when full', () => {
  const promoter = new WaitlistPromoter(new PrerequisiteEligibilityPolicy());
  const learners = [learner('b', []), learner('c', ['CS101']), learner('d', ['CS101'])];
  const roster = new Roster({ enrolled: [{ learnerId: 'a', enrolledAt: AT }], waitlist: [], nextSeq: 1 });
  roster.addWaitlisted('b', AT);
  roster.addWaitlisted('c', AT);
  roster.addWaitlisted('d', AT);
  const result = promoter.promote(roster, offering, learners, AT);
  assert.deepEqual(result, { promoted: 'c', removedIneligible: ['b'] });
  assert.deepEqual(roster.toState().enrolled.map((e) => e.learnerId), ['a', 'c']);
  assert.deepEqual(roster.toState().waitlist.map((w) => w.learnerId), ['d']);
  assert.deepEqual(promoter.promote(roster, offering, learners, AT), { promoted: null, removedIneligible: [] });
});

test('WaitlistPromoter treats a learner missing from the file as ineligible', () => {
  const promoter = new WaitlistPromoter(new PrerequisiteEligibilityPolicy());
  const roster = new Roster({ enrolled: [], waitlist: [], nextSeq: 1 });
  roster.addWaitlisted('ghost', AT);
  assert.deepEqual(promoter.promote(roster, offering, [], AT), { promoted: null, removedIneligible: ['ghost'] });
});
