# Design: Course Enrollment with FIFO Waitlist

Status: draft for review. No implementation exists yet. Scope: one course offering, Node.js command-line service, in-memory logic persisted to a local JSON file.

## 1. Policies and assumptions

| # | Policy | Decision |
|---|--------|----------|
| P1 | Prerequisite rule | The offering lists required course IDs. A learner is eligible only if all of them are in their completed courses. |
| P2 | Eligibility data | Synthetic seed data: a default offering config and a learner file with completed courses. |
| P3 | Ineligible learner requesting enrollment | Rejected with `PREREQUISITE_NOT_MET`. They are never enrolled or waitlisted. |
| P4 | Ineligible learner at promotion | Eligibility is re-checked when a seat opens. An ineligible waitlisted learner is **removed** from the waitlist (not skipped and kept), and the next learner in FIFO order is checked. |
| P5 | Seat opening | Promotion happens only as part of a drop of an enrolled learner. No other event promotes. |
| P6 | Enrolling once | A learner cannot be enrolled or waitlisted twice (`ALREADY_ENROLLED`, `ALREADY_WAITLISTED`). *Confirmed by the user:* a learner who dropped, or was removed at promotion, may request enrollment again as a new request. |
| P7 | Drop | Only enrolled learners can drop. A waitlisted learner cannot be "dropped". Anyone not enrolled gets `NOT_ENROLLED` and nothing changes. |
| P8 | Order | The waitlist is strictly FIFO by join order. Position is never changed. |

Invariant: after any operation finishes, if a seat is free the waitlist is empty. (A seat only frees on a drop, and the drop promotes until the seat is filled or the waitlist is exhausted.)

These policies are hard-coded in the service and documented here. There is no configurable policy engine; only the offering's capacity and prerequisite list, and the learners' completed courses, are data.

## 2. Use cases

Actor for all: a caller using the CLI, passing a learner ID. There is no login, role, or identity model.

| Use case | Preconditions | Outcome and result codes |
|----------|---------------|--------------------------|
| **Enroll** (learnerId) | Learner exists, not already enrolled or waitlisted, meets prerequisites. | Seat free: `ENROLLED`. Full: `WAITLISTED` with position. Errors: `ALREADY_ENROLLED`, `ALREADY_WAITLISTED`, `PREREQUISITE_NOT_MET`, `UNKNOWN_LEARNER`, `INVALID_REQUEST`. State unchanged on every error. |
| **Drop** (learnerId) | Learner is currently enrolled. | `DROPPED`, plus `promoted` (learnerId or none) and `removedIneligible` (list). Errors: `NOT_ENROLLED` (covers never enrolled, already dropped, waitlisted-only), `INVALID_REQUEST`. State unchanged on every error. |
| **View status** | None. | `STATUS`: capacity, seats used, enrolled list, waitlist in order. Read-only. |

## 3. Data model

```
Offering   { courseId, capacity, prerequisites: [courseId] }          (config, read-only)
Learner    { learnerId, completedCourses: [courseId] }                (seed data, read-only)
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

- **core/enrollmentService.js**: enroll, drop, status. Holds all policy logic. Takes a store and a lock as injected dependencies so tests can use a fake.
- **store/fileStore.js**: reads state, writes via temp file then rename (atomic), so a crash never leaves a half-written file.
- **store/fileLock.js**: exclusive lock using a lock file created with the `wx` flag, short retry with timeout, stale-lock cleanup.
- **cli.js**: thin layer. Commands: `enroll <id>`, `drop <id>`, `status`. Prints a JSON result with a `code`.

## 5. Locked flow: drop and promote

Every mutating operation (enroll and drop) runs inside one lock acquire, read, change, write, release. This is what makes "free the seat and promote" a single step.

```mermaid
sequenceDiagram
  participant C as CLI
  participant S as Service
  participant L as Lock
  participant T as Store
  C->>S: drop(learnerId)
  S->>L: acquire()
  S->>T: load()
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

The lock is released in a `finally`, so an error never leaves it held. Validation (empty or malformed ID, unknown learner) runs before taking the lock where possible.

## 6. Result and error codes

`ENROLLED`, `WAITLISTED`, `DROPPED`, `STATUS`, `ALREADY_ENROLLED`, `ALREADY_WAITLISTED`, `PREREQUISITE_NOT_MET`, `NOT_ENROLLED`, `UNKNOWN_LEARNER`, `INVALID_REQUEST`, `LOCK_TIMEOUT`. Each result is `{ ok, code, message, ...details }`. CLI exit code is 0 for success and non-zero for errors.

## 7. Test plan mapped to acceptance criteria

| AC | Requirement | Tests |
|----|-------------|-------|
| 1 | Enroll when capacity remains and prerequisites met | Enroll with free seat returns `ENROLLED`; capacity edge (last seat); re-enrollment after a drop and after removal at promotion succeeds. |
| 2 | Waitlist once when full; no duplicates | Full course returns `WAITLISTED` with position; repeat enroll returns `ALREADY_WAITLISTED`; repeat after enrolled returns `ALREADY_ENROLLED`; state has no duplicate records. |
| 3 | Drop promotes earliest eligible | Drop with a waitlist promotes the head; promotion order matches join order across several drops. |
| 4 | Ineligible not enrolled or promoted; policy applied consistently | Ineligible request rejected (P3); ineligible head removed at promotion and next learner promoted (P4); removed learner is no longer waitlisted. |
| 5 | Invalid and duplicate drops are safe | Drop of never-enrolled, waitlisted-only, and already-dropped learner return `NOT_ENROLLED` with state identical before and after; empty ID returns `INVALID_REQUEST`. |
| 6 | Required coverage | Available capacity, full capacity, duplicate requests, FIFO promotion, prerequisite failure, invalid and repeated drops (all above). Focused concurrency test: many parallel enrolls and drops against one state file, then assert enrolled count never exceeds capacity and no learner appears twice. Persistence test: state survives a process restart. |
| 7 | AI use recorded | `PROMPTS.md` entries record prompt, AI summary, accepted/edited/rejected, and verification. |

Tests use Node's built-in test runner against a temp state file, so there are no extra dependencies.

## 8. Open points

- Whether `status` should expose per-learner eligibility (currently no).

## 9. Out of scope (project boundaries)

- Only one offering's enroll, drop, and waitlist-promotion slice. Not a full registration product.
- No frontend, course catalog, payments, identity integrations, multi-term registration, or deployment.
- No new database: persistence is a local JSON file plus a lock file. There is no starter project, so the minimal Node.js CLI is the single approach used.
- No separate greenfield, brownfield, or ambiguous scenario variants.
- No configurable policy engine: the prerequisite and waitlist policies in section 1 are fixed.
