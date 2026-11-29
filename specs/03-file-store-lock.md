# Spec 03: File store and lock

## Goal
Durable, crash-safe state in one JSON file, plus an exclusive lock between processes on one machine.

## Interface
`src/store/fileStore.js`: `createFileStore(dataDir)` returns `{ loadOffering, loadLearners, loadState, saveState }` (all async). Files: `offering.json`, `learners.json`, `state.json` inside `dataDir`.
- `loadOffering` / `loadLearners`: read and parse the file on every call (never cached). A missing or invalid seed file throws a plain Error.
- `loadState`: missing `state.json` returns `{ enrolled: [], waitlist: [], nextSeq: 1 }`. Otherwise the file is parsed and **fully validated** against the rules below. Any failure throws an error with `code = 'STATE_CORRUPT'`, a `path` property (the state file), and a `reason` property naming the first rule broken (for example `waitlist[1].seq must be a positive integer`). The file is never modified.
- `saveState(state)`: write JSON to `state.json.<pid>.<random>.tmp` in `dataDir`, then rename over `state.json`. On failure remove the temp file.

### State validation rules (all enforced by `loadState`)
A learner ID is valid when it matches `/^[A-Za-z0-9_-]+$/`. A positive integer is a JavaScript integer greater than 0 (not a string, not 1.5).
1. The parsed value is a plain object (not `null`, not an array).
2. `enrolled` and `waitlist` are arrays.
3. Every `enrolled` entry is an object with a valid `learnerId` and a non-empty string `enrolledAt`.
4. Every `waitlist` entry is an object with a valid `learnerId`, a non-empty string `joinedAt`, and a positive integer `seq`.
5. `nextSeq` is a positive integer.
6. No learner ID appears twice in `enrolled`, twice in `waitlist`, or in both lists.
7. Waitlist `seq` values are strictly increasing along the array (so waitlist order is join order). Gaps are allowed (removed learners leave gaps).
8. Every waitlist `seq` is less than `nextSeq`.
9. `enrolled.length` does not exceed the `capacity` in `offering.json` (read during `loadState`). If `offering.json` itself is missing or invalid, that is a plain Error as in `loadOffering`, not `STATE_CORRUPT`.
Extra unknown fields are ignored. Validation does not check that learner IDs exist in `learners.json` (learner data is re-read and may change; the service handles missing learners at promotion).

`src/store/fileLock.js`: `createFileLock(dataDir, { timeoutMs = 5000, retryMs = 25, staleMs = 30000 })` returns `{ withLock(fn) }`.
- Lock file: `state.json.lock`, created with `fs.open(path, 'wx')`, containing the process ID and a random token.
- If creation fails with `EEXIST`: if the file's mtime is older than `staleMs`, delete it and retry immediately; otherwise wait `retryMs` and retry until `timeoutMs`, then throw an error with `code = 'LOCK_TIMEOUT'`, a `path` property (the lock file), and a message naming the lock file.
- `withLock(fn)` runs `fn`, and in a `finally` deletes the lock file only if it still holds this call's token. Errors from `fn` propagate after release.

## Non-goals
No network drives, no cross-machine locking, no caching, no migrations, no automatic repair of a corrupt state file.

## Test cases (write first), temp dir per test via `fs.mkdtemp` (each temp dir also holds a copy of the seed `offering.json`, capacity 2)
In `test/fileStore.test.js`:
1. `loadState` with no file returns the empty state and creates no file.
2. `saveState` then a new store instance `loadState` returns the same data (persistence across restart, AC6).
3. `saveState` leaves no `.tmp` files behind.
4. A valid state loads: two enrolled, waitlist with `seq` 2 and 5, `nextSeq` 6 (gaps are allowed).
5. **Table-driven corrupt-state test (AC5):** each of these files makes `loadState` throw `code === 'STATE_CORRUPT'` with `path` and a non-empty `reason`, and leaves the file bytes unchanged:
   - not JSON (`{not json`); JSON `null`; JSON array `[]` (rule 1)
   - `enrolled` missing; `enrolled` is an object; `waitlist` missing; `waitlist` is a string (rule 2)
   - an `enrolled` entry that is a string; with missing, empty, or invalid-character `learnerId` (`a b`); with missing `enrolledAt` (rule 3)
   - a `waitlist` entry with missing `learnerId`, missing `joinedAt`, missing `seq`, `seq` of `0`, `-1`, `1.5`, or `"2"` (rule 4)
   - `nextSeq` missing, `0`, `-1`, `1.5`, or `"3"` (rule 5)
   - duplicate ID inside `enrolled`, inside `waitlist`, and across both (rule 6)
   - waitlist `seq` values `[3, 2]` and `[2, 2]` (rule 7)
   - a waitlist `seq` equal to or greater than `nextSeq` (rule 8)
   - 3 enrolled entries with capacity 2 (rule 9)
6. `loadLearners` reflects an edit made between two calls (design P9).

In `test/fileLock.test.js`, using small timeouts (`timeoutMs: 200`, `retryMs: 10`, `staleMs: 100`):
7. `withLock` returns `fn`'s result and removes the lock file afterwards.
8. If `fn` throws, the error propagates and the lock file is removed.
9. While one `withLock` is running, a second call waits and runs only after the first finishes (record order of start/end).
10. A fresh lock file created by hand makes `withLock` throw `code === 'LOCK_TIMEOUT'` with `path` set to the lock file.
11. A lock file whose mtime is set (with `fs.utimes`) to older than `staleMs` is taken over and `withLock` succeeds.
12. `withLock` does not delete a lock file that now holds a different token.

## Acceptance criteria
Supports AC 5 and AC 6 (persistence, safe failure, corrupt state never overwritten). Implements design sections 4 and 6.

## Files to touch
`src/store/fileStore.js`, `src/store/fileLock.js`, `test/fileStore.test.js`, `test/fileLock.test.js`.

## Definition of done
All tests pass on Node 20; works with Windows path separators (use `path.join`); no dependencies; every validation rule above has at least one failing-input test.
