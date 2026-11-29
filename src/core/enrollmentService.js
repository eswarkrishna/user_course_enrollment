'use strict';

const ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const KNOWN_ERRORS = new Set(['STATE_CORRUPT', 'LOCK_TIMEOUT']);

const isValidId = (id) => typeof id === 'string' && ID_PATTERN.test(id);
const fail = (code, message) => ({ ok: false, code, message });

function isEligible(learners, offering, learnerId) {
  const learner = learners.find((l) => l.learnerId === learnerId);
  if (!learner) return false;
  return offering.prerequisites.every((p) => learner.completedCourses.includes(p));
}

function createEnrollmentService({ store, lock, clock }) {
  // Runs fn inside the lock with fresh data; maps known store/lock errors to results.
  async function run(fn) {
    try {
      return await lock.withLock(async () => {
        const offering = await store.loadOffering();
        const learners = await store.loadLearners();
        const state = await store.loadState();
        return fn({ offering, learners, state });
      });
    } catch (err) {
      if (err && KNOWN_ERRORS.has(err.code)) {
        return { ok: false, code: err.code, message: err.message };
      }
      throw err;
    }
  }

  const has = (list, id) => list.some((e) => e.learnerId === id);

  async function enroll(id) {
    if (!isValidId(id)) return fail('INVALID_REQUEST', 'Learner ID must be letters, digits, "_" or "-".');
    return run(async ({ offering, learners, state }) => {
      if (!learners.some((l) => l.learnerId === id)) return fail('UNKNOWN_LEARNER', `Unknown learner: ${id}.`);
      if (has(state.enrolled, id)) return fail('ALREADY_ENROLLED', `${id} is already enrolled.`);
      if (has(state.waitlist, id)) return fail('ALREADY_WAITLISTED', `${id} is already on the waitlist.`);
      if (!isEligible(learners, offering, id)) return fail('PREREQUISITE_NOT_MET', `${id} has not completed the prerequisites.`);
      const now = clock.now();
      if (state.enrolled.length < offering.capacity) {
        state.enrolled.push({ learnerId: id, enrolledAt: now });
        await store.saveState(state);
        return { ok: true, code: 'ENROLLED', learnerId: id };
      }
      state.waitlist.push({ learnerId: id, joinedAt: now, seq: state.nextSeq });
      state.nextSeq += 1;
      await store.saveState(state);
      return { ok: true, code: 'WAITLISTED', learnerId: id, position: state.waitlist.length };
    });
  }

  async function drop(id) {
    if (!isValidId(id)) return fail('INVALID_REQUEST', 'Learner ID must be letters, digits, "_" or "-".');
    return run(async ({ offering, learners, state }) => {
      if (!has(state.enrolled, id)) return fail('NOT_ENROLLED', `${id} is not enrolled.`);
      state.enrolled = state.enrolled.filter((e) => e.learnerId !== id);
      let promoted = null;
      const removedIneligible = [];
      while (state.enrolled.length < offering.capacity && state.waitlist.length > 0) {
        const head = state.waitlist.shift();
        if (isEligible(learners, offering, head.learnerId)) {
          state.enrolled.push({ learnerId: head.learnerId, enrolledAt: clock.now() });
          promoted = head.learnerId;
        } else {
          removedIneligible.push(head.learnerId);
        }
      }
      await store.saveState(state);
      return { ok: true, code: 'DROPPED', learnerId: id, promoted, removedIneligible };
    });
  }

  async function status() {
    return run(async ({ offering, state }) => ({
      ok: true,
      code: 'STATUS',
      courseId: offering.courseId,
      capacity: offering.capacity,
      seatsUsed: state.enrolled.length,
      enrolled: state.enrolled.map((e) => e.learnerId),
      waitlist: state.waitlist.map((w) => w.learnerId),
    }));
  }

  return { enroll, drop, status };
}

module.exports = { createEnrollmentService };
