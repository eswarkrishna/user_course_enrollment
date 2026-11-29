import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnrollmentService } from '../src/composition.ts';
import { FakeStore, PassThroughLock, FixedClock } from './helpers/fakes.ts';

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
  assert.deepEqual(await service.enroll('alice'), { ok: true, code: 'ENROLLED', learnerId: 'alice' });
  assert.deepEqual(await service.enroll('bob'), { ok: true, code: 'ENROLLED', learnerId: 'bob' });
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
  assert.deepEqual(await service.enroll('carol'), { ok: true, code: 'WAITLISTED', learnerId: 'carol', position: 1 });
  assert.deepEqual(await service.enroll('dave'), { ok: true, code: 'WAITLISTED', learnerId: 'dave', position: 2 });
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
  assert.deepEqual(r, { ok: true, code: 'DROPPED', learnerId: 'alice', promoted: 'carol', removedIneligible: [] });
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
