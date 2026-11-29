# Spec 02: Core service

## Goal
All enrollment rules, in small classes under `src/core/`, that know nothing about files or processes.

## Interface and class design (all in `src/core/`, TypeScript, see design section 4)
Types (`types.ts`): `Offering`, `Learner`, `EnrollmentState` (shape below), `ResultCode` (string-literal union of the design's result codes), and `Result` (`{ ok, code, message, ...details }`).

Ports (`ports.ts`, interfaces only, small on purpose):
- `ConfigSource`: `loadOffering()`, `loadLearners()` (array).
- `StateRepository`: `loadState()`, `saveState(state)`.
- `Lock`: `withLock<T>(fn: () => Promise<T>): Promise<T>`.
- `Clock`: `now(): string` (ISO).
- `EligibilityPolicy` (`EligibilityPolicy.ts`): `isEligible(learner: Learner | undefined, offering: Offering): boolean`.
All port methods are async except `Clock.now` and `EligibilityPolicy.isEligible`.

Classes, one responsibility each, each in its own file named after the class:
- `LearnerIdValidator`: `isValid(id: unknown): boolean` (non-empty string matching `/^[A-Za-z0-9_-]+$/`).
- `PrerequisiteEligibilityPolicy implements EligibilityPolicy`: true when the learner exists and every offering prerequisite is in `completedCourses`.
- `Roster`: wraps an `EnrollmentState`. Methods: `isEnrolled(id)`, `isWaitlisted(id)`, `seatsFree(capacity)`, `addEnrolled(id, at)`, `addWaitlisted(id, at)` (assigns `seq` from `nextSeq`, returns the 1-based position), `removeEnrolled(id)`, `takeWaitlistHead()`, `toState()`. It never lets a learner appear twice. It does not know the capacity: `seatsFree(capacity)` is `capacity - enrolled` and can be zero or negative, and the caller decides what to do.
- `WaitlistPromoter`: `promote(roster, offering, learners, now)` returns `{ promoted: string[], removedIneligible: string[] }`. While `roster.seatsFree(capacity) > 0` and the waitlist is not empty, take the head; eligible learners move to enrolled (and are listed in `promoted`, in FIFO order), ineligible ones are removed and listed. If no seat is free, or the course is at or over capacity, nothing changes.
- `TransactionRunner`: `run(fn)` runs `fn({ offering, learners, state })` inside `lock.withLock`, loading all three fresh. If the store or lock throws an error whose `code` is `STATE_CORRUPT` or `LOCK_TIMEOUT`, it returns `{ ok: false, code, message }`; any other error is rethrown.
- `EnrollHandler`, `DropHandler`, `StatusHandler`: one `handle(ctx[, id])` each, holding the rules below from step 2 of enroll and step 2 of drop onward. They get their collaborators through the constructor.
- `EnrollmentService`: facade with async `enroll(id)`, `drop(id)`, `status()`. It checks the ID format first, with `LearnerIdValidator`, **before** the lock is taken, so a bad ID never touches storage or waits for a lock; then it runs the matching handler through the `TransactionRunner`.
Constructors take collaborators as normal parameters assigned to fields (no parameter properties, so Node can run the files). State shape: `{ enrolled: [{learnerId, enrolledAt}], waitlist: [{learnerId, joinedAt, seq}], nextSeq }`. Empty state is `{ enrolled: [], waitlist: [], nextSeq: 1 }`.
- Every operation runs inside the lock, loads offering, learners, and state fresh, and calls `saveState` only when it changes something. A failed request never calls `saveState`.

## Behaviors
**Valid ID:** `LearnerIdValidator`, else `INVALID_REQUEST`.
**Eligible:** `PrerequisiteEligibilityPolicy`.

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

**Capacity changes in the file:** the offering is re-read on every operation, so its capacity can change between operations. Seats free are always computed as `capacity - enrolled.length`. If capacity was raised, one drop can leave several seats free: all are filled in FIFO order, `promoted` is the earliest promoted learner, and `alsoPromoted: [ids]` (present only when more than one learner was promoted) lists the rest. If capacity was lowered so that enrolled is at or over capacity, enroll puts eligible learners on the waitlist, and a drop promotes nobody (`promoted: null`) until enrolled drops below capacity. Enrolled learners are never removed because capacity was lowered.

**status():** return `{ ok: true, code: 'STATUS', courseId, capacity, seatsUsed, enrolled: [ids], waitlist: [ids in order] }`. Never saves.

## Non-goals
No file access, no CLI parsing, no promotion on any event other than `drop`, no policy options (one eligibility class only, per the design).

## Test cases (write first) in `test/core.test.ts`, using in-memory fakes (and small unit tests for `LearnerIdValidator`, `PrerequisiteEligibilityPolicy`, `Roster`, `WaitlistPromoter` in `test/coreUnits.test.ts`)
Fakes (typed to the ports): an in-memory `ConfigSource` and `StateRepository` that count `saveState` calls; a `Lock` that just runs `fn`; a `Clock` returning a fixed string. Tests build the service through the same wiring as `composition.ts` but with fakes. Use the seed offering (capacity 2, prerequisite `CS101`) and seed learners.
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
15. A `Lock` fake that throws `{ code: 'LOCK_TIMEOUT' }` directly: enroll, drop, and status each return `ok: false, code: 'LOCK_TIMEOUT'` and nothing is loaded or saved.
16. Invalid IDs are rejected before the lock is taken (the timeout lock is never reached).
17. Capacity raised to 4 with 3 waiting: one drop promotes all three in FIFO order (`promoted` first, `alsoPromoted` the rest).
18. Several free seats with an ineligible learner in the middle of the waitlist: ineligible removed, eligible promoted in order, no seat wasted.
19. Capacity lowered below the enrolled count: a drop promotes nobody and the waitlist is untouched.
20. Enrolling while over capacity joins the waitlist.
21. Waitlist positions and `seq` keep increasing across promotions and removals.

`test/coreUnits.test.ts` also covers: `Roster` (removing an enrolled learner leaves the waitlist and `nextSeq` alone; `seq` is never reused; `seatsFree` can be zero or negative and the roster does not enforce capacity; duplicates refused) and `WaitlistPromoter` (several free seats, fewer waiting learners than free seats, ineligible learners removed without using a seat, no free seat or over capacity, empty waitlist, learner missing from the file).

## Acceptance criteria
AC 1, 2, 3, 4, 5 and the in-process part of 6.

## Files to touch
`src/core/*.ts` (files named above), `test/core.test.ts`, `test/coreUnits.test.ts`, `test/helpers/fakes.ts`.

## Definition of done
All tests above pass; `npm run typecheck` passes; no `fs`, `process`, or import of store modules inside `src/core/`; `src/core/` depends only on the ports; every class has one responsibility; no result code outside the design's list.
