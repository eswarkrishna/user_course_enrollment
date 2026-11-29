# Spec 05: Concurrency tests

## Goal
Prove that the lock keeps enrollment, capacity, and the waitlist consistent when several processes act at once.

## Scope
Tests only (plus a small helper). Uses the real CLI, store, and lock. Each test uses a fresh temp data dir with `offering.json` (capacity 2, prerequisite `CS101`) and a generated `learners.json` of 12 eligible learners `u01`..`u12`. No production code changes; if a test exposes a bug, fix it in the owning spec's files.

## Interleaving rules (apply to every test)
1. **Lock acquisition order decides the interleaving**, not process start order. Processes are started together, and which one runs first is not controlled. Tests must not assume any start-order outcome.
2. **Each promotion uses the current waitlist head at that moment.** After one drop frees a seat and promotes the head, the next drop sees the new head. So the promoted learners are always the first waitlist entries, in waitlist order, but which drop promoted which learner depends on lock order.
3. **Assert invariants and sets, never a mapping from process start order to outcome.** Allowed assertions: counts, sets, uniqueness, relative order inside the state file, and consistency between returned results and the final state.

## Helper
`test/helpers/runParallel.ts`: `runParallel(commands, dataDir)` starts every CLI command as a child process (`child_process.spawn`) at the same time, waits for all to exit, and returns each parsed JSON result in the input order (input order is only for matching results to commands, not an execution order).

## Test cases (write first) in `test/concurrency.test.ts`
1. **Capacity holds under parallel enroll (AC 2, 6):** 10 processes enroll `u01`..`u10` at once. Exactly 2 results are `ENROLLED` and 8 are `WAITLISTED`. The 8 waitlist positions are exactly 1..8, each once. Final `status`: `enrolled.length === 2`, waitlist length 8, no learner appears twice, and the final waitlist order matches the returned positions (the learner that got position 1 is first, and so on).
2. **Duplicate requests (AC 2):** 6 processes enroll the same learner `u01` at once. Exactly 1 result is `ENROLLED`; the other 5 are `ALREADY_ENROLLED` (never a second record). Final state has `u01` once.
3. **Parallel drops promote the waitlist head in order (AC 3, 6):** after test 1's setup, record the waitlist order `W` and the two enrolled learners, then drop both enrolled learners at once. Both return `DROPPED`. Assert: the set of promoted learners across the two results is exactly the first two entries of `W`; each promoted learner appears in exactly one result; both promoted learners are now enrolled; in the final `enrolled` list they appear in the same relative order as in `W`; `enrolled.length === 2`; the remaining waitlist is the rest of `W` in its original order. Do not assert which of the two drops promoted which learner.
4. **Mixed load invariant (AC 6):** start with 2 enrolled and 6 waitlisted; run 4 more enrolls and 2 drops of enrolled learners at once. After all exit, assert: `enrolled.length <= 2`; no learner appears in both lists or twice in either; `seq` values strictly increase along the waitlist; every non-null `promoted` in a `DROPPED` result is enrolled in the final state or is one of the learners dropped in this run; every learner that was promoted came from the waitlist as it stood when the run started, in waitlist order relative to the other promoted learners.
5. **Lock cleanup:** after each test above, no `state.json.lock` or `.tmp` files remain in the data dir.

## Acceptance criteria
AC 2, 3, 5, 6 (focused concurrency test).

## Files to touch
`test/concurrency.test.ts`, `test/helpers/runParallel.ts`.

## Definition of done
Tests pass 10 times in a row on the author's machine (`for` loop or repeated `npm test`); total runtime under 30 seconds; no test depends on which process starts or finishes first.
