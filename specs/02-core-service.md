# Spec 02: Core service

## Goal
All enrollment rules in one module that knows nothing about files or processes.

## Interface (`src/core/enrollmentService.js`)
```
createEnrollmentService({ store, lock, clock }) -> { enroll(id), drop(id), status() }   // all async
```
- `store` (injected): `loadOffering()`, `loadLearners()` (array), `loadState()`, `saveState(state)`; all async.
- `lock`: `withLock(fn)` runs `fn` exclusively and returns its result (async).
- `clock`: `now()` returns an ISO string.
- State shape: `{ enrolled: [{learnerId, enrolledAt}], waitlist: [{learnerId, joinedAt, seq}], nextSeq }`. Empty state is `{ enrolled: [], waitlist: [], nextSeq: 1 }`.
- Every operation runs inside `lock.withLock`, loads offering, learners, and state fresh, and calls `saveState` only when it changes something. A failed request never calls `saveState`.
- If the store or lock throws an error with a `code` property of `STATE_CORRUPT` or `LOCK_TIMEOUT`, return `{ ok: false, code, message }`. Any other error is rethrown.

## Behaviors
**Valid ID:** non-empty string matching `/^[A-Za-z0-9_-]+$/`, else `INVALID_REQUEST`.
**Eligible:** the learner exists in learners and every offering prerequisite is in their `completedCourses`.

**enroll(id)** checks in this order, first failure wins:
1. invalid ID: `INVALID_REQUEST`
2. learner not in learners: `UNKNOWN_LEARNER`
3. in `enrolled`: `ALREADY_ENROLLED`
4. in `waitlist`: `ALREADY_WAITLISTED`
5. not eligible: `PREREQUISITE_NOT_MET`
6. `enrolled.length < capacity`: append to `enrolled`, return `{ ok: true, code: 'ENROLLED', learnerId }`
7. otherwise append `{learnerId, joinedAt, seq: nextSeq}`, increment `nextSeq`, return `{ ok: true, code: 'WAITLISTED', learnerId, position }` where `position` is 1-based place in the waitlist.

**drop(id):**
1. invalid ID: `INVALID_REQUEST`
2. not in `enrolled` (never enrolled, already dropped, or only waitlisted): `NOT_ENROLLED`, state untouched
3. remove from `enrolled`. While `enrolled.length < capacity` and waitlist not empty: take the head. If that learner is eligible now (re-read learners; a learner missing from the file counts as ineligible), move them to `enrolled` and set `promoted`; otherwise remove them from the waitlist and add their ID to `removedIneligible`.
4. save once, return `{ ok: true, code: 'DROPPED', learnerId, promoted: id or null, removedIneligible: [ids] }`.

**status():** return `{ ok: true, code: 'STATUS', courseId, capacity, seatsUsed, enrolled: [ids], waitlist: [ids in order] }`. Never saves.

## Non-goals
No file access, no CLI parsing, no promotion on any event other than `drop`, no policy options.

## Test cases (write first) in `test/core.test.js`, using in-memory fakes
Fakes: store holds objects in memory and counts `saveState` calls; lock just runs `fn`; clock returns a fixed string. Use the seed offering (capacity 2, prerequisite `CS101`) and seed learners.
1. AC1: enroll `alice` returns `ENROLLED`; enroll `bob` (last seat) returns `ENROLLED`; status shows both.
2. AC1: enroll `erin` returns `PREREQUISITE_NOT_MET` and `saveState` was not called.
3. AC2: with 2 enrolled, `carol` returns `WAITLISTED` position 1, `dave` position 2.
4. AC2: repeat `alice` returns `ALREADY_ENROLLED`; repeat `carol` returns `ALREADY_WAITLISTED`; no duplicates in state.
5. AC3: drop `alice` with `carol`, `dave` waiting: result `DROPPED`, `promoted: 'carol'`; waitlist is `[dave]`.
6. AC3: two drops in a row promote `carol` then `dave` (FIFO).
7. AC4: put `carol`, `dave` on the waitlist, then change `carol`'s completed courses to `[]` in the fake learners; drop `alice`: `promoted: 'dave'`, `removedIneligible: ['carol']`, `carol` is no longer waitlisted.
8. AC4: if every waitlisted learner is ineligible, drop returns `promoted: null`, all in `removedIneligible`, seat stays free.
9. AC1/P6: after `alice` drops, `alice` can enroll again.
10. AC5: drop of a never-enrolled learner, a waitlisted learner, and an already-dropped learner each return `NOT_ENROLLED` and state is deep-equal to before.
11. AC5: invalid IDs (empty, `undefined`, `'a b'`, number) return `INVALID_REQUEST` for enroll and drop; unknown learner returns `UNKNOWN_LEARNER`.
12. Enroll check order: an enrolled learner who is also now ineligible gets `ALREADY_ENROLLED`.
13. Store throwing `{code:'STATE_CORRUPT'}` returns `ok: false, code: 'STATE_CORRUPT'`.
14. After every operation in these tests, `enrolled.length <= capacity` and no learner appears twice across `enrolled` and `waitlist`.

## Acceptance criteria
AC 1, 2, 3, 4, 5 and the in-process part of 6.

## Files to touch
`src/core/enrollmentService.js`, `test/core.test.js`, `test/helpers/fakes.js`.

## Definition of done
All tests above pass; no `fs`, `process`, or `require` of store modules inside the service; no result code outside the design's list.
