# Spec 03: File store and lock

## Goal
Durable, crash-safe state in one JSON file, plus an exclusive lock between processes on one machine.

## Interface
`src/store/fileStore.js`: `createFileStore(dataDir)` returns `{ loadOffering, loadLearners, loadState, saveState }` (all async). Files: `offering.json`, `learners.json`, `state.json` inside `dataDir`.
- `loadOffering` / `loadLearners`: read and parse the file on every call (never cached). A missing or invalid seed file throws a plain Error.
- `loadState`: missing `state.json` returns `{ enrolled: [], waitlist: [], nextSeq: 1 }`. Unparseable JSON or a wrong shape throws an error with `code = 'STATE_CORRUPT'` and the file is left untouched.
- `saveState(state)`: write JSON to `state.json.<pid>.<random>.tmp` in `dataDir`, then rename over `state.json`. On failure remove the temp file.

`src/store/fileLock.js`: `createFileLock(dataDir, { timeoutMs = 5000, retryMs = 25, staleMs = 30000 })` returns `{ withLock(fn) }`.
- Lock file: `state.json.lock`, created with `fs.open(path, 'wx')`, containing the process ID and a random token.
- If creation fails with `EEXIST`: if the file's mtime is older than `staleMs`, delete it and retry immediately; otherwise wait `retryMs` and retry until `timeoutMs`, then throw an error with `code = 'LOCK_TIMEOUT'` and a message naming the lock file.
- `withLock(fn)` runs `fn`, and in a `finally` deletes the lock file only if it still holds this call's token. Errors from `fn` propagate after release.

## Non-goals
No network drives, no cross-machine locking, no caching, no migrations.

## Test cases (write first), temp dir per test via `fs.mkdtemp`
In `test/fileStore.test.js`:
1. `loadState` with no file returns the empty state and creates no file.
2. `saveState` then a new store instance `loadState` returns the same data (persistence across restart, AC6).
3. `saveState` leaves no `.tmp` files behind.
4. Corrupt `state.json` (`{not json`): `loadState` throws `code === 'STATE_CORRUPT'` and the file bytes are unchanged (AC5).
5. `loadLearners` reflects an edit made between two calls (design P9).

In `test/fileLock.test.js`, using small timeouts (`timeoutMs: 200`, `retryMs: 10`, `staleMs: 100`):
6. `withLock` returns `fn`'s result and removes the lock file afterwards.
7. If `fn` throws, the error propagates and the lock file is removed.
8. While one `withLock` is running, a second call waits and runs only after the first finishes (record order of start/end).
9. A fresh lock file created by hand makes `withLock` throw `code === 'LOCK_TIMEOUT'`.
10. A lock file whose mtime is set (with `fs.utimes`) to older than `staleMs` is taken over and `withLock` succeeds.
11. `withLock` does not delete a lock file that now holds a different token.

## Acceptance criteria
Supports AC 5 and AC 6 (persistence, safe failure). Implements design sections 4 and 6.

## Files to touch
`src/store/fileStore.js`, `src/store/fileLock.js`, `test/fileStore.test.js`, `test/fileLock.test.js`.

## Definition of done
All tests pass on Node 20; works with Windows path separators (use `path.join`); no dependencies.
