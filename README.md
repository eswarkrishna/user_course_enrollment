# Course enrollment

Enrollment, dropping and FIFO waitlist promotion for **one course offering**. A TypeScript command-line tool on Node, with state saved in a local file. Scope is deliberately small: no frontend, catalog, payments, identity or database.

New to running it? Use the [support runbook](docs/SUPPORT_RUNBOOK.md).

## Run

Needs Node 22.18 or newer (`node --version`). On an older Node, every npm script stops at once with `Node 22.18 or newer is required; found X`. The app has no runtime dependencies; `npm ci` installs only dev tools (TypeScript, Node types).

```
npm ci
npm start -- enroll alice
npm start -- drop alice
npm start -- status
npm start -- --help
npm test            # all tests, including the parallel-process concurrency tests
npm run typecheck
npm run smoke       # install health check
npm run demo        # self-checking 12-step walkthrough
npm run reset       # guarded reset (add -- --yes to really delete the state)
```

Every command prints one JSON line. Exit code 0 means success, 1 means the request was not carried out. `ENROLLMENT_DATA_DIR` selects the data folder (default `data/`); state is saved in `state.json` there.

## Seed data

`data/offering.json`: course `CS201`, capacity 2, prerequisite `CS101`.
`data/learners.json`: `alice`, `bob`, `carol`, `dave`, `frank` (completed `CS101`; `bob` also `MATH101`) and `erin` (completed nothing, so not eligible).

## Assumptions and policies

| | Policy |
|---|---|
| P1 | A learner is eligible only if every prerequisite course ID of the offering is in their completed courses. |
| P2 | Eligibility data is synthetic seed data (the two files above). |
| P3 | An ineligible learner who asks to enroll is rejected (`PREREQUISITE_NOT_MET`). They are never enrolled or waitlisted. |
| P4 | Eligibility is re-checked when a seat opens. An ineligible waitlisted learner is **removed** from the waitlist (not skipped and kept), and the next in FIFO order is checked. |
| P5 | Promotion happens only as part of a drop of an enrolled learner. |
| P6 | A learner cannot be enrolled or waitlisted twice. A learner who dropped, or was removed at promotion, may request enrollment again. |
| P7 | Only enrolled learners can drop. Anyone else gets `NOT_ENROLLED` and nothing changes. A waitlisted learner cannot be "dropped". |
| P8 | The waitlist is strictly FIFO by join order. |
| P9 | `learners.json` and `offering.json` are re-read on every operation, so edits take effect at the next check. |

The drop and the promotion happen in one step under an exclusive file lock (`state.json.lock`), so parallel commands cannot overfill the course or promote the same learner twice. The state file is written atomically and validated on every load (`STATE_CORRUPT` if damaged).

**Simulate an ineligible learner at promotion:** put learners on the waitlist, edit `data/learners.json` to remove `CS101` from the first waiting learner, then drop an enrolled learner. The waiting learner is removed and the next one is promoted. `npm run demo` shows this (steps 10 and 11).

## Result codes

| Code | Meaning |
|------|---------|
| `ENROLLED` | Learner has a seat. |
| `WAITLISTED` | Course full; learner joined the waitlist at `position`. |
| `ALREADY_ENROLLED` | Learner already has a seat. |
| `ALREADY_WAITLISTED` | Learner already waits. |
| `PREREQUISITE_NOT_MET` | Missing required courses (`missing`). |
| `UNKNOWN_LEARNER` | ID not in `learners.json`. |
| `DROPPED` | Seat freed; `promoted` and `removedIneligible` say what happened to the waitlist. |
| `NOT_ENROLLED` | Nothing to drop. |
| `STATUS` | Seats, enrolled and waitlist. |
| `INVALID_REQUEST` | Bad command or ID. |
| `LOCK_TIMEOUT` | The lock was busy too long. |
| `STATE_CORRUPT` | The state file is damaged (not changed). |
| `INTERNAL_ERROR` | Unexpected error. |

## Limits and out of scope

One machine, local disk, one offering. No database, frontend, catalog, payments, identity integration, multi-term registration or deployment, and no configurable policy engine. The lock assumes an operation finishes within 30 seconds.

## More

- Design: [docs/DESIGN.md](docs/DESIGN.md). Specs per task: [specs/](specs/README.md). Task list: [tasks.md](tasks.md).
- Prompt log, AI-use summary and acceptance-criteria-to-test map: [PROMPTS.md](PROMPTS.md).
