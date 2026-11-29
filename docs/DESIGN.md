# Design: Course Enrollment with FIFO Waitlist

Status: reviewed draft. No implementation exists yet. Scope: one course offering, Node.js command-line service, logic persisted to a local JSON file. Runtime: Node 20 LTS, written to work on Windows and Linux, tests use Node's built-in test runner (`node:test`) so there are no extra dependencies.

## 1. Policies and assumptions

| # | Policy | Decision |
|---|--------|----------|
| P1 | Prerequisite rule | The offering lists required course IDs. A learner is eligible only if all of them are in their completed courses. |
| P2 | Eligibility data | Synthetic seed data: an offering config (capacity 2, prerequisite `CS101`) and a learners file (about 6 learners with different completed courses). |
| P3 | Ineligible learner requesting enrollment | Rejected with `PREREQUISITE_NOT_MET`. They are never enrolled or waitlisted. |
| P4 | Ineligible learner at promotion | Eligibility is re-checked when a seat opens. An ineligible waitlisted learner is **removed** from the waitlist (not skipped and kept), and the next learner in FIFO order is checked. |
| P5 | Seat opening | Promotion happens only as part of a drop of an enrolled learner. No other event promotes. |
| P6 | Enrolling once | A learner cannot be enrolled or waitlisted twice (`ALREADY_ENROLLED`, `ALREADY_WAITLISTED`). *Confirmed by the user:* a learner who dropped, or was removed at promotion, may request enrollment again as a new request. |
| P7 | Drop | Only enrolled learners can drop. A waitlisted learner cannot be "dropped". Anyone not enrolled gets `NOT_ENROLLED` and nothing changes. |
| P8 | Order | The waitlist is strictly FIFO by join order. Position is never changed. |
| P9 | Learner data is re-read | The learners file is re-read on every operation, so a change to a learner's completed courses (by editing the file, or in a test) takes effect at the next check. This is what makes the re-check in P4 meaningful. |

Invariant: after any operation finishes, if a seat is free the waitlist is empty. (A seat only frees on a drop, and the drop promotes until the seat is filled or the waitlist is exhausted.)

These policies are hard-coded in the service and documented here. There is no configurable policy engine; only the offering's capacity and prerequisite list, and the learners' completed courses, are data.

## 2. Use cases

Actor for all: a caller using the CLI, passing a learner ID. There is no login, role, or identity model.

| Use case | Preconditions | Outcome and result codes |
|----------|---------------|--------------------------|
| **Enroll** (learnerId) | Learner exists, not already enrolled or waitlisted, meets prerequisites. | Seat free: `ENROLLED`. Full: `WAITLISTED` with position. Errors: `ALREADY_ENROLLED`, `ALREADY_WAITLISTED`, `PREREQUISITE_NOT_MET`, `UNKNOWN_LEARNER`, `INVALID_REQUEST`. State unchanged on every error. |
| **Drop** (learnerId) | Learner is currently enrolled. | `DROPPED`, plus `promoted` (learnerId or none) and `removedIneligible` (list). Errors: `NOT_ENROLLED` (covers never enrolled, already dropped, waitlisted-only), `INVALID_REQUEST`. State unchanged on every error. |
| **View status** | None. | `STATUS`: capacity, seats used, enrolled list, waitlist in order. Read-only, but taken under the lock (see section 5). |

**Check order for enroll** (first failure wins, nothing is changed on failure):
1. Valid ID, else `INVALID_REQUEST`. A valid ID is a non-empty string of letters, digits, `-` and `_`.
2. Learner exists, else `UNKNOWN_LEARNER`.
3. Not already enrolled, else `ALREADY_ENROLLED`.
4. Not already waitlisted, else `ALREADY_WAITLISTED`.
5. Prerequisites met, else `PREREQUISITE_NOT_MET`.
6. Seat free: `ENROLLED`. Otherwise `WAITLISTED`.

## 3. Data model

```
Offering   { courseId, capacity, prerequisites: [courseId] }          (config, read-only)
Learner    { learnerId, completedCourses: [courseId] }                (seed data, read on every operation)
State      { enrolled: [{ learnerId, enrolledAt }],
             waitlist: [{ learnerId, joinedAt, seq }],                (ordered by seq)
             nextSeq }                                                (persisted JSON file)
```

Capacity is fixed per offering. Seats free = `capacity - enrolled.length`.

## 4. Module layout (Node.js)

```mermaid
flowchart LR
  CLI[cli.js<br/>parse args, print result] --> SVC[core/enrollmentService.js<br/>rules + result codes]
  SVC --> ST[store/fileStore.js<br/>load, save atomically]
  SVC --> LK[store/fileLock.js<br/>exclusive lock file]
  SVC --> CFG[data/offering.json + learners.json<br/>synthetic seed]
  ST --> F[(data/state.json)]
```

- **core/enrollmentService.js**: enroll, drop, status. Holds all policy logic. Methods are async because the lock waits. Takes a store and a lock as injected dependencies so unit tests can use simple in-memory fakes.
- **store/fileStore.js**: reads state, writes via a uniquely named temp file (includes the process ID) then rename, so a crash never leaves a half-written file. Also reads the learners file.
- **store/fileLock.js**: exclusive lock using a lock file created with the `wx` flag, retrying briefly. See section 6.
- **cli.js**: thin layer. Commands: `enroll <id>`, `drop <id>`, `status`. Prints a JSON result with a `code`.

## 5. Locked flow: drop and promote

Every operation, including `status`, runs inside one lock: acquire, read, change, write, release. `status` takes the lock so it never reads the state file while another process is renaming it (this can fail on Windows). The lock is also what makes "free the seat and promote" a single step.

```mermaid
sequenceDiagram
  participant C as CLI
  participant S as Service
  participant L as Lock
  participant T as Store
  C->>S: drop(learnerId)
  S->>S: validate ID (INVALID_REQUEST if bad)
  S->>L: acquire()
  S->>T: load state and learners (fresh)
  alt learner not enrolled
    S->>L: release()
    S-->>C: NOT_ENROLLED (no change)
  else enrolled
    S->>S: remove learner from enrolled
    loop while seat free and waitlist not empty
      S->>S: take head of waitlist (FIFO)
      alt eligible now
        S->>S: move head to enrolled (promoted)
      else not eligible
        S->>S: remove head, add to removedIneligible
      end
    end
    S->>T: save() (atomic)
    S->>L: release()
    S-->>C: DROPPED {promoted, removedIneligible}
  end
```

The lock is released in a `finally`, so an error never leaves it held.

## 6. Lock, crash safety, and state-file edge cases

- **Lock file:** `state.json.lock` is created with the `wx` flag, so creation is atomic. It holds the owner's process ID and a random token. On release the owner deletes it only if the file still holds its own token.
- **Stale lock:** a lock file is stale only if it is older than 30 seconds. Until then a waiting process retries and finally returns `LOCK_TIMEOUT` with a message that names the lock file.
- **Safe takeover:** a blind delete of a stale lock is unsafe, because another process may remove it and create a new live lock in between. So a takeover takes a short-lived guard file (`state.json.lock.guard`), re-reads the lock, and deletes it only if its modification time and content are unchanged from the snapshot that showed it was stale. Then every process competes again through the normal atomic create. Details and tests are in spec 03.
- **Windows and Linux:** deletes are retried briefly on `EPERM`, `EBUSY`, and `EACCES`, because Windows can refuse a delete while another handle touches the file.
- **Crash safety:** state is only ever replaced by an atomic rename, so a crash leaves either the old or the new state, never a partial one. A crash while holding the lock leaves a lock file that becomes stale after 30 seconds.
- **Missing state file:** treated as an empty state (nothing enrolled, empty waitlist, `nextSeq` 1) and created on the first write.
- **Corrupt state file:** `loadState` validates the whole file (structure, required fields, unique IDs, `nextSeq`, waitlist `seq` order, capacity; rules in spec 03). On any failure the operation returns `STATE_CORRUPT` and the file is **never overwritten**, so nothing is lost.
- **Limits:** locking is for processes on one machine and one local disk. Network drives are not supported. Operations take milliseconds; if one ran longer than 30 seconds another process could take over, and the original owner would never delete the new owner's lock.

## 7. Result and error codes

`ENROLLED`, `WAITLISTED`, `DROPPED`, `STATUS`, `ALREADY_ENROLLED`, `ALREADY_WAITLISTED`, `PREREQUISITE_NOT_MET`, `NOT_ENROLLED`, `UNKNOWN_LEARNER`, `INVALID_REQUEST`, `LOCK_TIMEOUT`, `STATE_CORRUPT`. Each result is `{ ok, code, message, ...details }`. CLI exit code is 0 for success and non-zero for errors.

## 8. Test plan mapped to acceptance criteria

| AC | Requirement | Tests |
|----|-------------|-------|
| 1 | Enroll when capacity remains and prerequisites met | Enroll with free seat returns `ENROLLED`; capacity edge (last seat); re-enrollment after a drop and after removal at promotion succeeds. |
| 2 | Waitlist once when full; no duplicates | Full course returns `WAITLISTED` with position; repeat enroll returns `ALREADY_WAITLISTED`; repeat after enrolled returns `ALREADY_ENROLLED`; state has no duplicate records. |
| 3 | Drop promotes earliest eligible | Drop with a waitlist promotes the head; promotion order matches join order across several drops. |
| 4 | Ineligible not enrolled or promoted; policy applied consistently | Ineligible request rejected (P3); a waitlisted learner whose completed courses change to ineligible is removed at promotion and the next learner is promoted (P4, P9); removed learner is no longer waitlisted. |
| 5 | Invalid and duplicate drops are safe | Drop of never-enrolled, waitlisted-only, and already-dropped learner return `NOT_ENROLLED` with state identical before and after; empty or malformed ID returns `INVALID_REQUEST`; check order of enroll errors; every state-file validation rule returns `STATE_CORRUPT` and leaves the file untouched. |
| 6 | Required coverage | Available capacity, full capacity, duplicate requests, FIFO promotion, prerequisite failure, invalid and repeated drops (all above). **Concurrency test:** launch several CLI child processes at once (a mix of enrolls and drops) against one state file, then assert enrolled count never exceeds capacity, no learner appears twice, and the waitlist order is valid (invariants, not process start order). **Lock tests:** a fresh lock blocks a second process; a stale lock is taken over; a lock replaced during takeover is not deleted; two simultaneous takeovers never overlap. **Persistence test:** state survives a process restart. |
| 7 | AI use recorded | `PROMPTS.md` entries record prompt, AI summary, accepted/edited/rejected, and verification. |

Unit tests use in-memory fakes for the store and lock. Persistence, lock, and concurrency tests use a temp directory.

## 9. Build order (small chunks, separate PR for the code)

1. Project scaffold and seed data.
2. Core service with unit tests (all rules, no files).
3. File store and lock with persistence and lock tests.
4. CLI.
5. Concurrency test with child processes.
6. README with assumptions, and the final AI-use log.

Risks: Windows rename and lock behavior, and flaky concurrency tests (mitigated by the lock around every operation and by asserting invariants, not exact ordering across processes).

## 10. Open points

- Whether `status` should expose per-learner eligibility (currently no).

## 11. Out of scope (project boundaries)

- Only one offering's enroll, drop, and waitlist-promotion slice. Not a full registration product.
- No frontend, course catalog, payments, identity integrations, multi-term registration, or deployment.
- No new database: persistence is a local JSON file plus a lock file. There is no starter project, so the minimal Node.js CLI is the single approach used.
- No separate greenfield, brownfield, or ambiguous scenario variants.
- No configurable policy engine: the prerequisite and waitlist policies in section 1 are fixed.
