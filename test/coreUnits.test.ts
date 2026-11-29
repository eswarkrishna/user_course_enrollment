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
  assert.deepEqual(result, { promoted: ['c'], removedIneligible: ['b'] });
  assert.deepEqual(roster.toState().enrolled.map((e) => e.learnerId), ['a', 'c']);
  assert.deepEqual(roster.toState().waitlist.map((w) => w.learnerId), ['d']);
  assert.deepEqual(promoter.promote(roster, offering, learners, AT), { promoted: [], removedIneligible: [] });
});

test('WaitlistPromoter treats a learner missing from the file as ineligible', () => {
  const promoter = new WaitlistPromoter(new PrerequisiteEligibilityPolicy());
  const roster = new Roster({ enrolled: [], waitlist: [], nextSeq: 1 });
  roster.addWaitlisted('ghost', AT);
  assert.deepEqual(promoter.promote(roster, offering, [], AT), { promoted: [], removedIneligible: ['ghost'] });
});

const promoter = () => new WaitlistPromoter(new PrerequisiteEligibilityPolicy());
const roomFor = (n: number): Offering => ({ ...offering, capacity: n });
const names = (r: Roster, list: 'enrolled' | 'waitlist') => r.toState()[list].map((e) => e.learnerId);

test('Roster.removeEnrolled leaves the waitlist and nextSeq alone', () => {
  const r = new Roster({ enrolled: [], waitlist: [], nextSeq: 1 });
  r.addEnrolled('a', AT);
  r.addWaitlisted('b', AT);
  r.removeEnrolled('a');
  assert.deepEqual(names(r, 'waitlist'), ['b']);
  assert.equal(r.toState().nextSeq, 2);
  assert.equal(r.removeEnrolled('b'), false, 'a waitlisted learner cannot be removed as enrolled');
  assert.deepEqual(names(r, 'waitlist'), ['b']);
});

test('Roster seq is never reused after the head is taken', () => {
  const r = new Roster({ enrolled: [], waitlist: [], nextSeq: 1 });
  r.addWaitlisted('a', AT);
  r.addWaitlisted('b', AT);
  r.takeWaitlistHead();
  r.addWaitlisted('c', AT);
  assert.deepEqual(r.toState().waitlist.map((w) => w.seq), [2, 3]);
  assert.equal(r.toState().nextSeq, 4);
});

test('Roster.seatsFree can be zero or negative when enrolled count is at or over capacity, and the roster does not enforce capacity itself', () => {
  const r = new Roster({ enrolled: [], waitlist: [], nextSeq: 1 });
  r.addEnrolled('a', AT);
  r.addEnrolled('b', AT);
  assert.equal(r.seatsFree(2), 0);
  assert.equal(r.seatsFree(1), -1);
  r.addEnrolled('c', AT); // capacity is the caller's rule, not the roster's
  assert.equal(r.toState().enrolled.length, 3);
});

test('WaitlistPromoter fills several free seats in FIFO order and lists every promoted learner', () => {
  const learners = ['a', 'b', 'c', 'd'].map((id) => learner(id, ['CS101']));
  const r = new Roster({ enrolled: [], waitlist: [], nextSeq: 1 });
  for (const id of ['a', 'b', 'c', 'd']) r.addWaitlisted(id, AT);
  assert.deepEqual(promoter().promote(r, roomFor(3), learners, AT), { promoted: ['a', 'b', 'c'], removedIneligible: [] });
  assert.deepEqual(names(r, 'waitlist'), ['d']);
});

test('WaitlistPromoter with fewer waiting learners than free seats promotes them all and stops', () => {
  const r = new Roster({ enrolled: [], waitlist: [], nextSeq: 1 });
  r.addWaitlisted('a', AT);
  assert.deepEqual(promoter().promote(r, roomFor(5), [learner('a', ['CS101'])], AT), { promoted: ['a'], removedIneligible: [] });
  assert.equal(r.seatsFree(5), 4);
});

test('WaitlistPromoter removes ineligible learners without using a seat on them', () => {
  const learners = [learner('a', []), learner('b', ['CS101']), learner('c', []), learner('d', ['CS101'])];
  const r = new Roster({ enrolled: [], waitlist: [], nextSeq: 1 });
  for (const id of ['a', 'b', 'c', 'd']) r.addWaitlisted(id, AT);
  assert.deepEqual(promoter().promote(r, roomFor(2), learners, AT), { promoted: ['b', 'd'], removedIneligible: ['a', 'c'] });
  assert.deepEqual(names(r, 'enrolled'), ['b', 'd']);
});

test('WaitlistPromoter does nothing when no seat is free, or when capacity is already exceeded', () => {
  const learners = [learner('a', ['CS101']), learner('x', ['CS101']), learner('y', ['CS101'])];
  const r = new Roster({ enrolled: [], waitlist: [], nextSeq: 1 });
  r.addEnrolled('x', AT);
  r.addEnrolled('y', AT);
  r.addWaitlisted('a', AT);
  assert.deepEqual(promoter().promote(r, roomFor(2), learners, AT), { promoted: [], removedIneligible: [] });
  assert.deepEqual(promoter().promote(r, roomFor(1), learners, AT), { promoted: [], removedIneligible: [] });
  assert.deepEqual(names(r, 'waitlist'), ['a'], 'the waitlist is untouched');
});

test('WaitlistPromoter with an empty waitlist promotes nobody', () => {
  const r = new Roster({ enrolled: [], waitlist: [], nextSeq: 1 });
  assert.deepEqual(promoter().promote(r, roomFor(2), [], AT), { promoted: [], removedIneligible: [] });
});
