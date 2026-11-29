# Spec 07: Support runbook, demo, smoke test, and friendly output

## Goal
A support person with no development background can install, check, run, demo, reset, and troubleshoot this project using only the runbook, with minimal help from the developers.

## Sub-tasks
Build in this order; each has its own tests or checks first.

### 07a. Friendly messages and `--help`
- `src/core/messages.ts` (a `MessageCatalog` class or module) holds one plain-language message per result code; the handlers in `src/core/` and the CLI use it (no message strings elsewhere). Templates (`{x}` filled in):
  - `ENROLLED`: `{id} is enrolled.`
  - `WAITLISTED`: `The course is full. {id} is on the waitlist at position {n}.`
  - `DROPPED`: `{id} has dropped.` then, if someone was promoted, ` {p} was promoted from the waitlist.` then, if more than one learner was promoted, ` Also promoted: {list}.` then, if any were removed, ` Removed from the waitlist because prerequisites are no longer met: {list}.`
  - `ALREADY_ENROLLED`: `{id} is already enrolled. Nothing changed.`
  - `ALREADY_WAITLISTED`: `{id} is already on the waitlist. Nothing changed.`
  - `PREREQUISITE_NOT_MET`: `{id} has not completed the required course(s): {missing}. Not enrolled and not waitlisted.`
  - `NOT_ENROLLED`: `{id} is not currently enrolled, so there is nothing to drop. Nothing changed.`
  - `UNKNOWN_LEARNER`: `No learner with ID {id} was found in learners.json. Check the spelling.`
  - `INVALID_REQUEST`: `Learner ID must be letters, digits, - or _ (for example: alice). Run with --help for usage.`
  - `LOCK_TIMEOUT`: `Another operation is using the data and did not finish in time. Try again in a few seconds. If it keeps happening, see the runbook section on LOCK_TIMEOUT (lock file: {path}).`
  - `STATE_CORRUPT`: `The state file {path} could not be read. It has not been changed. See the runbook section on STATE_CORRUPT.`
  - `STATUS`: `{courseId}: {seatsUsed} of {capacity} seats taken, {n} on the waitlist.`
  - `INTERNAL_ERROR`: `Something unexpected went wrong: {detail}. Please send this output to the developer.`
- The `LOCK_TIMEOUT` and `STATE_CORRUPT` errors from the store and lock carry a `path` property; this is already required by spec 03 (and its tests). `STATE_CORRUPT` also carries a `reason`, which the CLI adds to the JSON result as a `reason` field (not to the message).
- CLI: `--help` and `-h` print plain-text usage (commands, `ENROLLMENT_DATA_DIR`, two examples) to stdout and exit 0. This is the only CLI output that is not JSON. No arguments or an unknown command still return the JSON `INVALID_REQUEST` of spec 04, and its message mentions `--help`.

### 07b. Demo: `npm run demo`
`scripts/demo.ts` copies the seed data to a temp folder (never touches `data/`), runs these steps through the real CLI, and prints `Step N: <what>` followed by `  -> <CODE>: <message>`:
1. status (empty); 2. enroll `alice` (ENROLLED); 3. enroll `bob` (ENROLLED); 4. enroll `carol` (WAITLISTED 1); 5. enroll `dave` (WAITLISTED 2); 6. enroll `erin` (PREREQUISITE_NOT_MET); 7. enroll `alice` again (ALREADY_ENROLLED); 8. drop `alice` (DROPPED, promoted `carol`); 9. drop `alice` again (NOT_ENROLLED); 10. note "simulating a records change: dave's completed courses are cleared" and edit the temp learners file; 11. drop `bob` (DROPPED, promoted none, removed `dave`); 12. status (only `carol` enrolled, waitlist empty).
Ends with `Demo finished: all 12 steps behaved as expected.` and exit 0. If any step differs from expectation, print which step, the expected and actual code, and exit 1.

### 07c. Smoke test: `npm run smoke`
`scripts/smoke.ts` prints one line per check, `PASS`, `WARN`, or `FAIL`, with a fix hint on any `FAIL`:
1. Node version is 22.18 or newer (hint: install Node 22 LTS).
2. `offering.json` and `learners.json` exist and are valid in the data dir (hint: restore them from the repository).
3. Data dir is writable (create and delete a temp file; hint: check folder permissions).
4. In a temp copy, CLI `status` returns `STATUS`.
5. In a temp copy, enroll then drop of `alice` returns `ENROLLED` then `DROPPED`.
6. Existing `state.json`, if present, parses and passes the state validation rules of spec 03 (`WARN` with a `STATE_CORRUPT` hint if not; `PASS` with "no state yet" if absent).
7. A `state.json.lock` older than 30 seconds, or a `state.json.lock.guard` older than 5 seconds, gives `WARN` (stale; the next operation will clear it).
It never changes the real state. Final line `All checks passed.` and exit 0, or `N check(s) failed.` and exit 1.

### 07d. Reset: `npm run reset`
`scripts/reset.ts` (not a CLI command; the service is untouched). Without `--yes` it prints what it would delete and exits 0 having deleted nothing. With `--yes` (`npm run reset -- --yes`) it deletes `state.json`, `state.json.lock`, and `state.json.lock.guard` from the data dir (whichever exist). If a lock file younger than 30 seconds, or a guard file younger than 5 seconds, exists it refuses (someone may be running a command) and exits 1. If none of the files exist it prints `Nothing to reset.` and exits 0.

### 07e. Support runbook: `docs/SUPPORT_RUNBOOK.md`
Plain language, short sentences, no assumed developer knowledge. Sections:
1. What this tool does (3 lines).
2. What you need: Node 22.18 or newer (`node --version`); no other installs and no `npm install` needed.
3. First check: `npm run smoke`, with real example output.
4. See it work: `npm run demo`, with real example output.
5. Every command (`enroll`, `drop`, `status`, `--help`) with one real example output each.
6. Result codes table: code, what it means, what to do (all 12 codes).
7. Reset: `npm run reset`, then `npm run reset -- --yes`; warn that it erases all enrollments and waitlist.
8. Reading the state file: where it is, what `enrolled`, `waitlist`, `seq`, `nextSeq` mean, with a real example. Never edit it by hand.
9. Simulating a changed learner record (edit `learners.json`).
10. Troubleshooting: `LOCK_TIMEOUT` (wait, retry, check for a stuck window, then `npm run reset` only if the lock is old; lock files `state.json.lock` and `state.json.lock.guard` are normal short-lived files and clear themselves after 30 and 5 seconds); `STATE_CORRUPT` (do not delete; copy the file, then ask the developer; reset only with approval; the `reason` field says what is wrong); `UNKNOWN_LEARNER`; wrong Node version; permission denied; Windows tips (use PowerShell, quote paths with spaces).
11. When to escalate and what to send: the command, its full output, `node --version`, and a copy of `state.json`.
All example outputs must be pasted from real runs, not written by hand.

## Non-goals
No new CLI commands, no change to policies or result codes, no installer, no GUI, no logging system.

## Checks first
In `test/support.test.ts` (scripts run as child processes against temp dirs):
1. `--help` and `-h`: exit 0, output contains `enroll`, `drop`, `status`, `ENROLLMENT_DATA_DIR`. No args: JSON `INVALID_REQUEST` whose message contains `--help`.
2. Each message template renders with the exact text above for sample values (one assertion per code), and no message is empty.
3. `LOCK_TIMEOUT` and `STATE_CORRUPT` results include the `path` in the message, and `STATE_CORRUPT` results include a `reason` field.
4. `npm run demo`: exit 0, prints 12 steps and the final line, and `data/state.json` does not exist afterwards.
5. `npm run smoke` in a good setup: exit 0, final line `All checks passed.`. With `learners.json` missing: exit 1, a `FAIL` line with a hint. With an invalid `state.json` (for example a duplicate learner ID): a `WARN` line. With a lock file older than 30 seconds: a `WARN` line; with a guard file older than 5 seconds: a `WARN` line.
6. `npm run reset` without `--yes`: files still exist. With `--yes`: `state.json`, the lock file, and the guard file are removed. With a fresh lock file or a fresh guard file: exit 1 and nothing removed. With nothing to reset: `Nothing to reset.`, exit 0.
7. By hand, from a clean clone on a machine that has only Node 22.18+: follow `docs/SUPPORT_RUNBOOK.md` top to bottom without any other help. Record where you got stuck and fix the runbook until it works.

## Acceptance criteria
AC 5 (clear results for invalid and repeated requests, in plain language) and AC 6 (tests); supports AC 7 by keeping the log current. Delivers the "support person can run it" requirement.

## Files to touch
`src/core/messages.ts`, `src/core/DropHandler.ts`, `EnrollHandler.ts`, `StatusHandler.ts` and `TransactionRunner.ts` (use messages), `src/cli.ts` (help, messages, `reason` field), `scripts/demo.ts`, `scripts/smoke.ts`, `scripts/reset.ts`, `package.json` (scripts `demo`, `smoke`, `reset`), `docs/SUPPORT_RUNBOOK.md`, `README.md` (link to the runbook), `test/support.test.ts`.

## Definition of done
All checks above pass, including the by-hand check 7; `npm test` still passes; runbook examples are real output.
