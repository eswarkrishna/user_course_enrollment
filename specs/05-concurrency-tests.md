# Spec 05: Concurrency tests

## Goal
Prove that the lock keeps enrollment, capacity, and the waitlist consistent when several processes act at once.

## Scope
Tests only (plus a small helper). Uses the real CLI, store, and lock. Each test uses a fresh temp data dir with `offering.json` (capacity 2, prerequisite `CS101`) and a generated `learners.json` of 12 eligible learners `u01`..`u12`. No production code changes; if a test exposes a bug, fix it in the owning spec's files.

## Helper
`test/helpers/runParallel.js`: `runParallel(commands, dataDir)` starts every CLI command as a child process (`child_process.spawn`) at the same time, waits for all to exit, and returns each parsed JSON result in the input order.

## Test cases (write first) in `test/concurrency.test.js`
1. **Capacity holds under parallel enroll (AC 2, 6):** 10 processes enroll `u01`..`u10` at once. Exactly 2 results are `ENROLLED` and 8 are `WAITLISTED`. The 8 waitlist positions are exactly 1..8, each once. Final `status`: `enrolled.length === 2`, waitlist length 8, no learner appears twice, and the waitlist order matches the order of positions returned.
2. **Duplicate requests (AC 2):** 6 processes enroll the same learner `u01` at once. Exactly 1 result is `ENROLLED`; the other 5 are `ALREADY_ENROLLED` (never a second record). Final state has `u01` once.
3. **Parallel drops promote in FIFO order (AC 3, 6):** after test 1's setup, drop both enrolled learners at once. Both return `DROPPED`; the two promoted learners are the first two in the waitlist order from before the drops, with no duplicates; `enrolled.length === 2`; the remaining waitlist keeps its original order.
4. **Mixed load invariant (AC 6):** start with 2 enrolled and 6 waitlisted; run 4 more enrolls and 2 drops of enrolled learners at once. After all exit, `enrolled.length <= 2`, no learner appears in both lists or twice in either, and every `DROPPED` result's `promoted` (if any) is now enrolled or has since dropped.
5. **Lock cleanup:** after each test above, no `state.json.lock` or `.tmp` files remain in the data dir.

Assert invariants and sets, not the exact interleaving between processes.

## Acceptance criteria
AC 2, 3, 5, 6 (focused concurrency test).

## Files to touch
`test/concurrency.test.js`, `test/helpers/runParallel.js`.

## Definition of done
Tests pass 10 times in a row on the author's machine (`for` loop or repeated `npm test`); total runtime under 30 seconds.
