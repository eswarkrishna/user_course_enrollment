import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnrollmentService } from '../src/composition.ts';
import { FakeStore, PassThroughLock, TimeoutLock, FixedClock } from './helpers/fakes.ts';

function setup() {
  const store = new FakeStore();
  const lock = new PassThroughLock();
  const service = createEnrollmentService({ config: store, state: store, lock, clock: new FixedClock() });
  return { store, lock, service };
}

function checkInvariants(store: FakeStore): void {
  const { enrolled, waitlist } = store.state;
  assert.ok(enrolled.length <= store.offering.capacity, 'enrolled must not exceed capacity');
  const ids = [...enrolled, ...waitlist].map((e) => e.learnerId);
  assert.equal(new Set(ids).size, ids.length, 'no learner may appear twice');
}

async function fill(service: ReturnType<typeof setup>['service']): Promise<void> {
  await service.enroll('alice');
  await service.enroll('bob');
}

test('1. enroll with capacity remaining succeeds (AC1)', async () => {
  const { store, service } = setup();
  assert.deepEqual(await service.enroll('alice'), { ok: true, code: 'ENROLLED', learnerId: 'alice', message: 'alice is enrolled.' });
  assert.deepEqual(await service.enroll('bob'), { ok: true, code: 'ENROLLED', learnerId: 'bob', message: 'bob is enrolled.' });
  const s = await service.status();
  assert.equal(s.code, 'STATUS');
  assert.equal(s.courseId, 'CS201');
  assert.equal(s.capacity, 2);
  assert.equal(s.seatsUsed, 2);
  assert.deepEqual(s.enrolled, ['alice', 'bob']);
  checkInvariants(store);
});

test('2. ineligible learner is rejected and nothing is saved (AC1)', async () => {
  const { store, service } = setup();
  const r = await service.enroll('erin');
  assert.equal(r.ok, false);
  assert.equal(r.code, 'PREREQUISITE_NOT_MET');
  assert.equal(store.saveCount, 0);
});

test('3. full course puts eligible learners on the waitlist in order (AC2)', async () => {
  const { store, service } = setup();
  await fill(service);
  assert.deepEqual(await service.enroll('carol'), { ok: true, code: 'WAITLISTED', learnerId: 'carol', position: 1, message: 'The course is full. carol is on the waitlist at position 1.' });
  assert.deepEqual(await service.enroll('dave'), { ok: true, code: 'WAITLISTED', learnerId: 'dave', position: 2, message: 'The course is full. dave is on the waitlist at position 2.' });
  checkInvariants(store);
});

test('4. duplicate requests create no duplicate records (AC2)', async () => {
  const { store, service } = setup();
  await fill(service);
  await service.enroll('carol');
  assert.equal((await service.enroll('alice')).code, 'ALREADY_ENROLLED');
  assert.equal((await service.enroll('carol')).code, 'ALREADY_WAITLISTED');
  assert.equal(store.state.enrolled.length, 2);
  assert.equal(store.state.waitlist.length, 1);
  checkInvariants(store);
});

test('5. drop promotes the earliest waitlisted learner (AC3)', async () => {
  const { store, service } = setup();
  await fill(service);
  await service.enroll('carol');
  await service.enroll('dave');
  const r = await service.drop('alice');
  assert.deepEqual(r, { ok: true, code: 'DROPPED', learnerId: 'alice', promoted: 'carol', removedIneligible: [], message: 'alice has dropped. carol was promoted from the waitlist.' });
  assert.deepEqual(store.state.waitlist.map((w) => w.learnerId), ['dave']);
  checkInvariants(store);
});

test('6. two drops promote FIFO (AC3)', async () => {
  const { store, service } = setup();
  await fill(service);
  await service.enroll('carol');
  await service.enroll('dave');
  assert.equal((await service.drop('alice')).promoted, 'carol');
  assert.equal((await service.drop('bob')).promoted, 'dave');
  assert.deepEqual(store.state.enrolled.map((e) => e.learnerId), ['carol', 'dave']);
  checkInvariants(store);
});

test('7. ineligible waitlisted learner is removed at promotion (AC4)', async () => {
  const { store, service } = setup();
  await fill(service);
  await service.enroll('carol');
  await service.enroll('dave');
  store.learners.find((l) => l.learnerId === 'carol')!.completedCourses = [];
  const r = await service.drop('alice');
  assert.equal(r.promoted, 'dave');
  assert.deepEqual(r.removedIneligible, ['carol']);
  assert.ok(!store.state.waitlist.some((w) => w.learnerId === 'carol'));
  checkInvariants(store);
});

test('8. all waitlisted learners ineligible leaves the seat free (AC4)', async () => {
  const { store, service } = setup();
  await fill(service);
  await service.enroll('carol');
  await service.enroll('dave');
  for (const l of store.learners) if (['carol', 'dave'].includes(l.learnerId)) l.completedCourses = [];
  const r = await service.drop('alice');
  assert.equal(r.promoted, null);
  assert.deepEqual(r.removedIneligible, ['carol', 'dave']);
  assert.equal(store.state.enrolled.length, 1);
  assert.equal(store.state.waitlist.length, 0);
});

test('9. a dropped learner can enroll again (P6)', async () => {
  const { service } = setup();
  await service.enroll('alice');
  await service.drop('alice');
  assert.equal((await service.enroll('alice')).code, 'ENROLLED');
});

test('10. drop of non-enrolled learners returns NOT_ENROLLED and changes nothing (AC5)', async () => {
  const { store, service } = setup();
  await fill(service);
  await service.enroll('carol');
  await service.drop('bob'); // promotes carol; bob is now already dropped
  await service.enroll('dave'); // course is full again (alice, carol), so dave and frank are waitlisted
  await service.enroll('frank');
  const before = structuredClone(store.state);
  const saves = store.saveCount;
  for (const id of ['frank', 'bob', 'erin']) {
    const r = await service.drop(id); // waitlisted, already dropped, never enrolled
    assert.equal(r.ok, false);
    assert.equal(r.code, 'NOT_ENROLLED');
  }
  assert.deepEqual(store.state, before);
  assert.equal(store.saveCount, saves);
});

test('11. invalid IDs and unknown learners (AC5)', async () => {
  const { store, service } = setup();
  for (const bad of ['', undefined, 'a b', 42]) {
    assert.equal((await service.enroll(bad)).code, 'INVALID_REQUEST');
    assert.equal((await service.drop(bad)).code, 'INVALID_REQUEST');
  }
  assert.equal((await service.enroll('zed')).code, 'UNKNOWN_LEARNER');
  assert.equal(store.saveCount, 0);
});

test('12. check order: enrolled learner who became ineligible gets ALREADY_ENROLLED', async () => {
  const { store, service } = setup();
  await service.enroll('alice');
  store.learners.find((l) => l.learnerId === 'alice')!.completedCourses = [];
  assert.equal((await service.enroll('alice')).code, 'ALREADY_ENROLLED');
});

test('13. STATE_CORRUPT and LOCK_TIMEOUT become results, other errors are rethrown', async () => {
  const { store, service } = setup();
  store.failWith = Object.assign(new Error('bad state'), { code: 'STATE_CORRUPT' });
  const r = await service.enroll('alice');
  assert.equal(r.ok, false);
  assert.equal(r.code, 'STATE_CORRUPT');
  store.failWith = Object.assign(new Error('busy'), { code: 'LOCK_TIMEOUT' });
  assert.equal((await service.status()).code, 'LOCK_TIMEOUT');
  store.failWith = new Error('boom');
  await assert.rejects(() => service.status(), /boom/);
});

test('14. data is loaded inside the lock and status never saves', async () => {
  const { store, lock, service } = setup();
  const outside: string[] = [];
  for (const name of ['loadOffering', 'loadLearners', 'loadState'] as const) {
    const original = store[name].bind(store) as () => Promise<unknown>;
    (store as any)[name] = async () => { if (lock.depth === 0) outside.push(name); return original(); };
  }
  await service.enroll('alice');
  await service.drop('alice');
  await service.status();
  assert.deepEqual(outside, [], 'all loads must happen inside withLock');
  const saves = store.saveCount;
  await service.status();
  assert.equal(store.saveCount, saves);
});

test('15. a lock that times out returns LOCK_TIMEOUT for every operation and touches nothing (AC5)', async () => {
  const store = new FakeStore();
  let loads = 0;
  for (const name of ['loadOffering', 'loadLearners', 'loadState'] as const) {
    (store as any)[name] = async () => { loads += 1; return {}; };
  }
  const service = createEnrollmentService({ config: store, state: store, lock: new TimeoutLock(), clock: new FixedClock() });
  for (const result of [await service.enroll('alice'), await service.drop('alice'), await service.status()]) {
    assert.equal(result.ok, false);
    assert.equal(result.code, 'LOCK_TIMEOUT');
    assert.equal(typeof result.message, 'string');
  }
  assert.equal(loads, 0, 'nothing may be loaded without the lock');
  assert.equal(store.saveCount, 0);
});

test('16. invalid IDs are rejected before the lock is taken', async () => {
  const store = new FakeStore();
  const service = createEnrollmentService({ config: store, state: store, lock: new TimeoutLock(), clock: new FixedClock() });
  assert.equal((await service.enroll('a b')).code, 'INVALID_REQUEST');
  assert.equal((await service.drop('')).code, 'INVALID_REQUEST');
});

test('17. several free seats (capacity raised in the file): one drop fills all of them in FIFO order', async () => {
  const { store, service } = setup();
  await fill(service);
  for (const id of ['carol', 'dave', 'frank']) await service.enroll(id);
  store.offering.capacity = 4; // offering is re-read on every operation
  const r = await service.drop('alice');
  assert.deepEqual(r, { ok: true, code: 'DROPPED', learnerId: 'alice', promoted: 'carol', alsoPromoted: ['dave', 'frank'], removedIneligible: [], message: 'alice has dropped. carol was promoted from the waitlist. Also promoted: dave, frank.' });
  assert.deepEqual(store.state.enrolled.map((e) => e.learnerId), ['bob', 'carol', 'dave', 'frank']);
  assert.equal(store.state.waitlist.length, 0);
  checkInvariants(store);
});

test('18. several free seats with an ineligible learner in the middle of the waitlist', async () => {
  const { store, service } = setup();
  await fill(service);
  for (const id of ['carol', 'dave', 'frank']) await service.enroll(id);
  store.offering.capacity = 3;
  store.learners.find((l) => l.learnerId === 'dave')!.completedCourses = [];
  const r = await service.drop('alice'); // enrolled 1, capacity 3: two seats free
  assert.equal(r.promoted, 'carol');
  assert.deepEqual(r.alsoPromoted, ['frank']);
  assert.deepEqual(r.removedIneligible, ['dave']);
  assert.deepEqual(store.state.enrolled.map((e) => e.learnerId), ['bob', 'carol', 'frank']);
  checkInvariants(store);
});

test('19. capacity lowered in the file: a drop that leaves the course at or over capacity promotes nobody', async () => {
  const { store, service } = setup();
  await fill(service);
  await service.enroll('carol');
  store.offering.capacity = 1; // two enrolled, capacity one
  const r = await service.drop('alice');
  assert.equal(r.code, 'DROPPED');
  assert.equal(r.promoted, null);
  assert.equal(store.state.enrolled.length, 1);
  assert.deepEqual(store.state.waitlist.map((w) => w.learnerId), ['carol']);
});

test('20. enrolling while over capacity joins the waitlist', async () => {
  const { store, service } = setup();
  await fill(service);
  store.offering.capacity = 1;
  assert.equal((await service.enroll('carol')).code, 'WAITLISTED');
});

test('21. waitlist positions and seq keep increasing across promotions and removals', async () => {
  const { store, service } = setup();
  await fill(service);
  await service.enroll('carol');
  await service.enroll('dave');
  await service.drop('alice'); // carol promoted, dave stays
  assert.equal((await service.enroll('frank')).position, 2);
  const seqs = store.state.waitlist.map((w) => w.seq);
  assert.deepEqual(seqs, [...seqs].sort((a, b) => a - b));
  assert.ok(seqs.every((q) => q < store.state.nextSeq));
});
