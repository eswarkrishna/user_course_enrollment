# Spec 06: README and AI-use log

## Goal
A reader can run the project and see the assumptions, and the AI-use record is complete.

## Scope
**`README.md`** (short) with these sections:
1. What it is: one offering, enroll, drop, FIFO waitlist, TypeScript CLI on Node, file persistence.
2. Run: `npm ci` (dev tools only: the app has no runtime dependencies), then `npm start -- enroll alice`, `drop`, `status`; `ENROLLMENT_DATA_DIR`; `npm test`; Node 22.18+.
3. Seed data: offering `CS201`, capacity 2, prerequisite `CS101`; the six learners and who is ineligible (`erin`).
4. Assumptions and policies P1-P9 copied from `docs/DESIGN.md`, including: ineligible requester rejected; ineligible waitlisted learner removed at promotion; promotion only on drop; re-enrollment allowed; learners file re-read every operation.
5. Result codes table with one line each.
6. How to simulate an ineligible learner at promotion: edit `data/learners.json` between operations.
7. Limits and out of scope: single machine and local disk, no database, no frontend (list from design section 11).
8. Link to `docs/DESIGN.md` and `specs/`.

**`PROMPTS.md`** final pass:
- Add a short "AI-use summary" section at the top listing each engineering activity where AI was used (design, review, specs, each implementation chunk, tests), with accepted/edited/rejected counts and how each was verified (tests run, review).
- Confirm every entry from 15 onward has AI response, disposition, and verification filled in with real results (test output, not intentions).
- Add an acceptance-criteria table mapping AC 1-7 to the test names or files that cover them.

## Non-goals
No new features, no code changes, no rewording of earlier prompts (the log is append-only).

## Test cases
Documentation check, done by hand:
1. Following the README commands from a clean clone on Node 22.18+ works as written (run them).
2. Every result code in the table exists in the code (search for each).
3. Every AC row names an existing test file.

## Acceptance criteria
AC 7 (AI use recorded and verified); documents the assumptions required by the problem statement.

## Files to touch
`README.md`, `PROMPTS.md`.

## Definition of done
Checks 1-3 done and recorded in the final `PROMPTS.md` entry; `npm test` still passes.
