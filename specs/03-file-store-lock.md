# Spec 03: File store and lock

## Goal
Durable, crash-safe state in one JSON file, plus an exclusive lock between processes on one machine.

## Interface
Two small classes (interface segregation), both in `src/store/`: `FileConfigSource` (implements `ConfigSource`: `loadOffering`, `loadLearners`) and `FileStateRepository` (implements `StateRepository`: `loadState`, `saveState`). Both are constructed with `dataDir`; all methods are async. Files: `offering.json`, `learners.json`, `state.json` inside `dataDir`.
- `loadOffering` / `loadLearners`: read and parse the file on every call (never cached). A missing or invalid seed file throws a plain Error.
- `loadState`: missing `state.json` returns `{ enrolled: [], waitlist: [], nextSeq: 1 }`. Otherwise the file is parsed and **fully validated** against the rules below. Any failure throws an error with `code = 'STATE_CORRUPT'`, a `path` property (the state file), and a `reason` property naming the first rule broken (for example `waitlist[1].seq must be a positive integer`). The file is never modified.
- `saveState(state)`: write JSON to `state.json.<pid>.<random>.tmp` in `dataDir`, then rename over `state.json`. On failure remove the temp file.

### State validation rules (all enforced by `loadState`)
A learner ID is valid when it matches `/^[A-Za-z0-9_-]+$/`. A positive integer is a number for which `Number.isInteger` is true and that is greater than 0 (not a string, not 1.5).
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

## Lock: `src/store/FileLock.ts`
`class FileLock implements Lock`, constructed with `(dataDir, { timeoutMs = 5000, retryMs = 25, staleMs = 30000, guardStaleMs = 5000, hooks = {} })`, with `withLock<T>(fn): Promise<T>`. `hooks` exists only so tests can pause at exact points (see tests).

### Files
- Lock file `state.json.lock`, created with `fs.open(path, 'wx')`, content `{ "pid": <number>, "token": "<random>", "createdAt": "<iso>" }`, then closed. Normal owners only create it when it does not exist, so creation is atomic.
- Guard file `state.json.lock.guard`, created with `wx`. It serializes **stale-lock takeover only** and is held for milliseconds.

### Acquire
1. Try to create the lock file. Success: the caller owns the lock (remember its own token).
2. On `EEXIST`, take a **snapshot** of the current lock: `mtimeMs` and exact file content (an empty or unparseable file is allowed and has content `''` or the raw text).
3. If `now - snapshot.mtimeMs <= staleMs`: not stale. Wait `retryMs` and go back to step 1, until `timeoutMs` has passed, then throw an error with `code = 'LOCK_TIMEOUT'`, a `path` property (the lock file), and a message naming the lock file.
4. If stale, run the **takeover** below, then go back to step 1 (never assume the lock is free; always compete through the `wx` create).

### Takeover (safe against a replaced lock)
The danger: between the snapshot and the delete, another process may have removed the stale lock and created a new one, and a blind delete would remove the new owner's live lock. Prevent it with a guard and a re-check:
1. Call `hooks.afterStaleDetected?.()` (test only).
2. Acquire the guard file with `wx`, retrying every `retryMs` until `timeoutMs` (then `LOCK_TIMEOUT` naming the guard file). If the guard file is older than `guardStaleMs`, remove it and retry (a process crashed while holding it; this window is milliseconds, so this is best effort).
3. **Under the guard**, read the lock file again. Delete it only if all are true: the file exists, its `mtimeMs` equals the snapshot's, its content equals the snapshot's content, and it is still older than `staleMs`. Otherwise do nothing (someone else already took over).
4. Delete with up to 5 retries, 10 ms apart, on `EPERM`, `EBUSY`, or `EACCES` (Windows can briefly refuse a delete while antivirus or another handle touches the file). Ignore `ENOENT`.
5. Release the guard (delete the guard file) in a `finally`.
Only one process at a time can be between steps 3 and 4. While the stale lock file exists, nobody can create a new one, so it cannot change between the re-check and the delete.

### Release
`withLock(fn)` runs `fn`, and in a `finally` reads the lock file and deletes it **only if its content still holds this call's token**. If it holds another token or is absent (the lock was taken over because `fn` ran longer than `staleMs`), leave it alone. Errors from `fn` propagate after release. Delete uses the same retry rule as takeover step 4.

### Stated limits
- Operations are expected to take milliseconds. If `fn` runs longer than `staleMs`, another process may legitimately take over; the original owner then never deletes the new owner's lock (token check).
- Works on one machine and one local disk, on Windows and Linux. Network drives are not supported.

## Non-goals
No cross-machine locking, no caching, no migrations, no automatic repair of a corrupt state file, no lock heartbeat.

## Test cases (write first), temp dir per test via `fs.mkdtemp` (each temp dir also holds a copy of the seed `offering.json`, capacity 2)
In `test/fileStore.test.ts`:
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

In `test/fileLock.test.ts`, using small timeouts (`timeoutMs: 300`, `retryMs: 10`, `staleMs: 100`, `guardStaleMs: 100`):
7. `withLock` returns `fn`'s result and removes the lock file afterwards.
8. If `fn` throws, the error propagates and the lock file is removed.
9. While one `withLock` is running, a second call waits and runs only after the first finishes (record order of start/end).
10. A fresh lock file created by hand makes `withLock` throw `code === 'LOCK_TIMEOUT'` with `path` set to the lock file.
11. A lock file whose mtime is set (with `fs.utimes`) to older than `staleMs` is taken over and `withLock` succeeds.
12. `withLock` does not delete a lock file that now holds a different token (release check).
13. **Replaced lock survives takeover:** create a stale lock. Use `hooks.afterStaleDetected` to replace the lock file with a fresh live lock (new content, current mtime) after the snapshot. The takeover must not delete it: the live lock file is still present afterwards with the new content, and `withLock` ends in `LOCK_TIMEOUT`.
14. **Two takeovers, no overlap:** on one stale lock, start two `withLock` calls at the same time. Both succeed, and their critical sections never overlap (a shared flag is never set when entering).
15. **Stale guard:** a guard file older than `guardStaleMs` does not block a takeover; a fresh guard file makes a takeover wait and end in `LOCK_TIMEOUT` naming the guard file.
16. After tests 7, 11, and 14, no `state.json.lock` or `state.json.lock.guard` remains.
17. Delete retry: with a stubbed `fs.unlink` that fails twice with `EPERM` and then succeeds, release still removes the lock file.

## Acceptance criteria
Supports AC 5 and AC 6 (persistence, safe failure, corrupt state never overwritten, no lost lock). Implements design sections 4 and 6.

## Files to touch
`src/store/FileConfigSource.ts`, `src/store/FileStateRepository.ts`, `src/store/FileLock.ts`, `test/fileStore.test.ts`, `test/fileLock.test.ts`.

## Definition of done
All tests pass on Node 22.18+; `npm run typecheck` passes; works with Windows path separators (use `path.join`); no dependencies; every validation rule has a failing-input test; tests 13 and 14 pass 10 times in a row.
