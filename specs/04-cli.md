# Spec 04: CLI

## Goal
A thin command-line layer that wires the service, store, and lock together through `src/composition.ts` and prints one JSON result.

## Interface (`src/cli.ts`)
```
node src/cli.ts enroll <learnerId>
node src/cli.ts drop <learnerId>
node src/cli.ts status
```
- Data directory: environment variable `ENROLLMENT_DATA_DIR`, default `<repo>/data`.
- Wiring: `new FileConfigSource(dir)`, `new FileStateRepository(dir)`, `new FileLock(dir)`, a clock `{ now: () => new Date().toISOString() }`, passed to `createEnrollmentService({ config, state, lock, clock })` from `src/composition.ts`.
- Output: exactly one line of JSON on stdout (the service result), nothing else on stdout.
- Exit code: `0` when `ok` is true, `1` when `ok` is false.
- Missing learner ID for `enroll` or `drop`, or an unknown command: print `{ ok: false, code: 'INVALID_REQUEST', message }` with a usage hint, exit `1`.
- Unexpected errors (not a result code): print `{ ok: false, code: 'INTERNAL_ERROR', message }`, exit `1`.

## Non-goals
No interactive prompts, no flags, no colors, no extra commands (no reset).

## Test cases (write first) in `test/cli.test.ts`
Run the CLI with `child_process.spawnSync(process.execPath, ['src/cli.ts', ...])`, `ENROLLMENT_DATA_DIR` set to a temp dir containing copies of the seed offering and learners.
1. `status` on a fresh dir: exit 0, JSON `code: 'STATUS'`, empty lists.
2. `enroll alice` then `enroll bob` then `enroll carol`: codes `ENROLLED`, `ENROLLED`, `WAITLISTED` (position 1); exit 0 each.
3. State survives between runs: `status` after step 2 lists `alice`, `bob` enrolled and `carol` waitlisted.
4. `drop alice` promotes `carol` (`promoted: 'carol'`).
5. `drop alice` again: exit 1, `code: 'NOT_ENROLLED'`.
6. `enroll erin`: exit 1, `PREREQUISITE_NOT_MET`.
7. `enroll` with no ID, and `bogus`: exit 1, `INVALID_REQUEST`.
8. Corrupt `state.json` in the temp dir: exit 1, `STATE_CORRUPT`, file unchanged.
9. stdout is a single line that parses as JSON in every case above.

## Acceptance criteria
AC 1-5 end to end through a real process; AC 6 persistence between processes.

## Files to touch
`src/cli.ts`, `src/composition.ts`, `test/cli.test.ts`, `test/helpers/tempData.ts` (creates a temp dir with seed copies).

## Definition of done
All tests pass; `npm start -- status` works from the repo root.
