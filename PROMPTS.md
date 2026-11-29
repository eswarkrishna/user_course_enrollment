# Prompt Log

This file records every prompt the user has given for this project, verbatim, in order, with a timestamp (UTC) and a short note on what was done in response. It exists so the implementation can be traced back to the instructions that drove it.

**Convention (append-only):** add new entries at the bottom with the next number. Never edit or delete earlier prompts; if a prior note needs correcting, add a clarification in a new entry's note.

**Entry fields (from entry 7 onward, to satisfy the acceptance criterion on recording AI use):** each entry has the verbatim prompt, then:
- **AI response / summary:** what the AI produced or proposed.
- **Disposition:** accepted, edited, or rejected, with the reason.
- **Verification:** how the resulting work was checked (tests run, manual check, review).

Entries 1-6 were recorded before this format was adopted and keep their original `Done:` note.

---

## AI-use summary (acceptance criterion 7)

AI (Claude) was used for every engineering activity below. Every prompt is logged verbatim in the entries after this section, with the AI response, whether it was accepted, edited or rejected, and how the result was verified.

| Activity | Entries | Outcome | How verified |
|----------|---------|---------|--------------|
| Clarifying the problem and policies | 4-8, 10 | 1 AI proposal rejected (entry 8: skip-and-retain was replaced by the user's "remove" policy); the rest accepted | Policies re-read against the user's answers and the acceptance criteria |
| Design, scope check and review | 9, 12-14 | Accepted; review findings applied to `docs/DESIGN.md` | Cross-checked against acceptance criteria 1-7 and scope boundaries |
| Specs and task list | 15-17, 22 | Accepted; entry 16 edited (a typo was interpreted) | Spec-to-design and coverage-table checks |
| Handling PR review comments | 18-20, 25-28, 30 | Accepted; reviewer points adopted, some strengthened (entries 19, 20, 28) | Re-read against each comment; CI on the PR |
| Implementation B1-B9 (tests first) | 23-24, 27, 34-39 | Accepted; small deviations recorded in each entry | Tests seen failing first, then passing; typecheck; CI on Node 22.18.0 and 22.x, Linux and Windows |
| Support runbook B10 and README B11 | 40-41 | Accepted | Every example pasted from real runs; README commands run; checks recorded in entry 41 |

**Test result at the end of B10:** `npm test` 131 of 131 pass, `npm run typecheck` clean.

## Acceptance criteria to tests

| AC | Covered by |
|----|-----------|
| 1 Enroll when capacity remains and prerequisite met | `test/core.test.ts` tests 1, 2, 9; `test/cli.test.ts` tests 2 to 5, 6 |
| 2 Full course: waitlist once, no duplicate records | `test/core.test.ts` tests 3, 4; `test/concurrency.test.ts` tests 1, 2 |
| 3 Drop promotes the earliest eligible waitlisted learner | `test/core.test.ts` tests 5, 6, 17; `test/concurrency.test.ts` test 3; `test/demo.test.ts` test 4 |
| 4 Ineligible learner not enrolled or promoted, policy applied consistently | `test/core.test.ts` tests 2, 7, 8, 18; `test/coreUnits.test.ts` (WaitlistPromoter cases); `test/demo.test.ts` test 4 (steps 10 and 11) |
| 5 Invalid requests and duplicate drops give clear results, no corruption | `test/core.test.ts` tests 10, 11, 12, 13, 15, 16; `test/cli.test.ts` tests 7, 8, 10, 11; `test/support.test.ts`; `test/messages.test.ts`; `test/fileStore.test.ts` (32 corrupt-state cases) |
| 6 Tests for capacity, full course, duplicates, FIFO, prerequisite failure, invalid and repeated drops; concurrency test | All of the above plus `test/concurrency.test.ts` (parallel child processes) and `test/fileLock.test.ts` |
| 7 AI use recorded with disposition and verification | This file |

---

## 1. 2026-11-29 17:06 UTC (project topic)

> create a working project on the problem description thats going to be provided. All the required inputs will be given. Everything will be provided including boundary for the implementation

**Done:** Project set up; waiting for the problem description and implementation boundaries.

## 2. 2026-11-29 17:08 UTC

> Record all prompts and maintain record for the same for the implementation of the project in an md file

**Done:** Created this `PROMPTS.md`; future prompts will be appended here as implementation proceeds.

## 3. 2026-11-29 17:10 UTC

> I provided access to repo

**Done:** Retried after GitHub write access was granted; created the working branch and pushed this file.

## 4. 2026-11-29 17:12 UTC

> Ask me questions for the below problem description "Implement enrollment, dropping, and FIFO waitlist promotion for one course offering in the provided starter
> project. A learner may enroll only once. When the course is full, eligible learners join the waitlist. If a seat
> opens, promote the earliest eligible learner. Use the starter's data model; if none is provided, a small service or
> command-line prototype with an in-memory store is sufficient.
> State the prerequisite and waitlist assumptions. In particular, define whether an ineligible learner is skipped or
> remains waiting, and apply that policy consistently." Dont implement anything yet. Lets see how much is understood about the problem

**Done:** Recorded the problem description. No implementation started; clarifying questions sent to the user.

## 5. 2026-11-29 17:23 UTC

> Here are the answers " 1. ineligible learner needs to be removed and keep position 2. We might come back on this question 3. yes correct. 4. Invalid requests and duplicate drops return clear results without corrupting enrollment, capacity, or waitlist
> state. 5.Yes, but only for enrolled learners, and a waitlisted learner can't be "dropped". Dropping an enrolled learner frees their seat and promotes the earliest eligible waitlisted learner, all in one locked step. Anyone not enrolled, whether never enrolled or already dropped, gets NOT_ENROLLED and nothing changes. 6. there is no starter project. Build a small in memory command line service. But make sure you persist it in local file system for time being. Language is - NodeJs 7. Yes tests are needed I will share acceptance criteria 8. Seat opening shouldnt trigger promotion as of now." Let me know for further questions.

**Done:** Recorded the answers to the clarifying questions. Still no implementation; follow-up questions pending.

## 6. 2026-11-29 17:27 UTC

> Answer 1 :- a 2 :- OK as a Placeholder 3:- yes 4. you can use default config and completed courses for time being as synthetic data 5. sure. Hope this answers your question

**Done:** Recorded the answers to the follow-up questions. Still no implementation; waiting for the acceptance criteria.

## 7. 2026-11-29 17:28 UTC

> Here is the acceptance criteria :- "Enrollment succeeds when capacity remains and the learner satisfies the stated prerequisite rule.
> 2. When full, an eligible learner joins the waitlist once; duplicate enrollment requests do not create duplicate
> records.
> 3. Dropping an enrolled learner opens a seat and promotes the earliest eligible waitlisted learner according to
> the documented eligibility policy.
> 4. An ineligible learner is not enrolled or promoted. The documented policy for skipping or retaining that
> learner is applied consistently.
> 5. Invalid requests and duplicate drops return clear results without corrupting enrollment, capacity, or waitlist
> state.
> 6. Tests cover available capacity, full capacity, duplicate requests, FIFO promotion, prerequisite failure, and
> invalid or repeated drops. If the starter uses concurrent requests, preserve its transaction or locking pattern
> and add a focused concurrency test where practical.
> 7. Use AI for at least one engineering activity. Record the prompts used, relevant AI response or summary,
> whether each suggestion was accepted, edited, or rejected, and how the resulting work was verified." . Let me know for further questions. Dont implement anything yet.

- **AI response / summary:** Recorded the acceptance criteria; no implementation. Criterion 7 requires AI-use tracking, so this log now carries per-entry fields for it (see header).
- **Disposition:** Accepted (format change to this log).
- **Verification:** Header and entry reviewed by reading the file; nothing else to verify yet.

## 8. 2026-11-29 17:30 UTC

> Based on your thoughts what will happen when "what happens when an ineligible learner reachesthe front of the queue."

- **AI response / summary:** Pointed out that the earlier answer ("removed and keep position") is ambiguous: removed from the queue, or skipped while keeping their place. Proposed skip-and-retain as the default: when a seat opens, walk the queue in FIFO order, skip anyone who fails the prerequisite check at that moment (they stay in the queue at their original position), and promote the first eligible learner. Asked the user to confirm which reading they meant.
- **Disposition:** Rejected (my skip-and-retain proposal). The user chose **remove** instead: at promotion time, an ineligible waitlisted learner is removed from the waitlist (not skipped and kept), and the next learner in FIFO order is then checked. Clarification recorded after the user's reply; the AI summary above is left as originally written.
- **Verification:** None yet (design decision only; nothing implemented). To be covered by a prerequisite-failure test at promotion time.

## 9. 2026-11-29 17:32 UTC

> yes this looks so far. Now start thinking like an architect and define the usecases and high level design and start documenting the same.

- **User confirmation:** "yes this looks so far" confirms the **remove** policy from entry 8 (ineligible waitlisted learner is removed at promotion time).
- **AI response / summary:** Wrote `docs/DESIGN.md`: policies and assumptions, use cases (enroll, drop, view status) with preconditions and result codes, data model, Node.js module layout (core service, file-backed store, file lock, CLI) with a mermaid diagram, the locked drop-and-promote flow as a sequence diagram, result codes, and a test plan mapped to acceptance criteria 1-7. No implementation code.
- **Disposition:** Pending user review. One assumption flagged for confirmation: a learner who dropped or was removed may request enrollment again.
- **Verification:** Cross-checked each design section against acceptance criteria 1-7 and the user's recorded answers (entries 5, 6, 8). Diagrams are mermaid text and have not been rendered yet.

## 10. 2026-11-29 17:38 UTC

> yes he can enroll again

- **AI response / summary:** Marked design policy P6 as confirmed: a learner who dropped, or was removed from the waitlist at promotion, may request enrollment again as a new request. Removed the item from the design's open points and added a re-enrollment test to the test plan (AC 1).
- **Disposition:** Accepted (user decision confirming the flagged assumption).
- **Verification:** Re-read `docs/DESIGN.md` P6, open points and test plan after the edit.

## 11. 2026-11-29 17:39 UTC

> I am reviewing the design. No Implementation yet.

- **AI response / summary:** No action; waiting for the user's design review. No implementation started.
- **Disposition:** Not applicable (no AI suggestion made).
- **Verification:** Not applicable.

## 12. 2026-11-29 17:43 UTC

> Here are the scope boundaries of this activity "Implement only one offering's enrollment, drop, and waitlist-promotion slice; do not build the full
> registration product.
> Do not add a frontend, course catalog, payments, identity integrations, multi-term registration,deployment, or a new database unless the starter project requires it.
> Do not implement separate greenfi eld, brownfi eld, and ambiguous scenarios. Work in the supplied starter;otherwise use the minimal service or CLI fallback described above.
> State the prerequisite and waitlist assumptions; do not build a confi gurable policy engine." As a project manager for this activity let me know for any questions.

- **AI response / summary:** Checked `docs/DESIGN.md` against the boundaries. Found it already within scope (one offering, file persistence only, hard-coded policies). Made three small edits: removed the "admin" actor wording (implied a role model), stated that policies are hard-coded with no policy engine, and added an "Out of scope" section (design section 9).
- **Disposition:** Accepted (scope boundaries applied to the design).
- **Verification:** Re-read each design section against every boundary line; no implementation code exists to check.

## 13. 2026-11-29 17:45 UTC

> As a Product manager , Architect,  Project Manager review the overall design and let me know for any further questions

- **AI response / summary:** Reviewed `docs/DESIGN.md` through product, architect, and project-manager lenses without changing it. Main findings: (1) "re-check at promotion" can never fail if learner data is read-only seed data, so learner data should be re-read on every operation so tests and demos can change eligibility; (2) stale-lock cleanup can race and needs a conservative rule; (3) `status` should also take the lock to avoid reading a file mid-rename (the user's path suggests Windows); (4) the concurrency test must use separate processes, since one Node process is single-threaded; (5) the order of checks in enroll needs to be fixed; (6) a corrupt or missing state file needs defined behavior. Proposed build order in small chunks and listed open questions with defaults.
- **Disposition:** Pending user answers to the open questions; design not yet changed.
- **Verification:** Review done by reading the design against the acceptance criteria and scope boundaries; nothing executable yet.

## 14. 2026-11-29 17:50 UTC

> update the design doc if need be

- **AI response / summary:** Updated `docs/DESIGN.md` with the review's recommended defaults and the build order. Changes: learners file re-read on every operation (new policy P9); stale lock only after 30 seconds, otherwise `LOCK_TIMEOUT`; `status` takes the lock; concurrency test uses several CLI child processes; fixed enroll check order (ID, unknown learner, already enrolled, already waitlisted, prerequisite, capacity) with an ID format rule; state-file edge cases (missing file starts empty, corrupt file returns `STATE_CORRUPT` and is never overwritten, unique temp file names); Node 20 LTS with the built-in `node:test` runner; seed data of capacity 2, prerequisite `CS101`, about 6 learners; build order in six chunks.
- **Disposition:** Accepted. The user asked for the design update after the review (entry 13), and the six recommended defaults, build order and test runner are confirmed. The Node version and seed data values remain the proposed defaults and can still be changed.
- **Verification:** Re-read the updated design against acceptance criteria 1-7, the scope boundaries and the review findings. An attempt to syntax-check the mermaid diagrams in a headless browser was blocked by the environment, so the two diagrams are still unrendered; they use basic flowchart and sequence syntax.

## 15. 2026-11-29 17:55 UTC

> As a Delivery lead for this project divide the activity to understandable tasks and build specs around the same. We will use spec driven development for implementation.

- **AI response / summary:** Split the work into six tasks following the design's build order and wrote one spec per task under `specs/` plus `specs/README.md` (index with dependencies, conventions, and acceptance-criteria coverage). Each spec has goal, scope and non-goals, interface and exact behaviors with result codes, tests to write first, files to touch, and a definition of done. Concrete choices made to remove ambiguity: seed offering `CS201` (capacity 2, prerequisite `CS101`) and six named learners (`erin` is the ineligible one); service takes injected store, lock, and clock; CLI uses `ENROLLMENT_DATA_DIR`, prints one JSON line, exit 0 or 1; lock file `state.json.lock` with token and 30-second stale rule. No implementation code.
- **Disposition:** Pending user review.
- **Verification:** Cross-checked each spec against `docs/DESIGN.md` (policies, check order, result codes, lock rules) and against acceptance criteria 1-7 using the coverage table in `specs/README.md`. Nothing executable yet.

## 16. 2026-11-29 17:59 UTC

> Also include a task where a support guy should be able to execute this project with very minimal health. Have sub tasks if needed.

- **AI response / summary:** Read "very minimal health" as "very minimal help": a support person can run the project with little help from developers. Added `specs/07-support-runbook.md` with five sub-tasks: (a) plain-language messages for every result code and `--help`; (b) `npm run demo`, a 12-step self-checking walkthrough on a temp copy of the seed data; (c) `npm run smoke`, an install health check with fix hints; (d) `npm run reset`, a guarded state reset (dry run unless `--yes`, refuses if a fresh lock exists); (e) `docs/SUPPORT_RUNBOOK.md` with real example outputs, a result-code table, state-file reading guide, and troubleshooting for `LOCK_TIMEOUT` and `STATE_CORRUPT`. Updated `specs/README.md` (index, build order with 07 before 06, coverage table). Reset is a separate script, not a CLI command, so the service and the design's scope are unchanged.
- **Disposition:** Edited my own reading of the prompt (typo interpreted) and pending user review.
- **Verification:** Checked spec 07 against spec 04 (the only CLI output that is not JSON is `--help`, and no-args still returns JSON) and against the design's out-of-scope list. Nothing executable yet.

## 17. 2026-11-29 18:02 UTC

> List all tasks in a tasks.md file in proper order

- **AI response / summary:** Created `tasks.md` at the repo root: Part A (planning and documentation, all done) and Part B (implementation tasks B1-B11 in build order, with 07a-07e as B6-B10 before the README task B11). Each task has an ID, title, spec link, dependencies, a status checkbox, and the acceptance criteria it covers. Added the parallel-work order and a project definition of done.
- **Disposition:** Pending user review.
- **Verification:** Checked that every spec section (01-07, including 07a-07e) appears exactly once, that dependencies match `specs/README.md`, and that every acceptance criterion 1-7 is covered by at least one task. Nothing executable yet.

## 18. 2026-11-29 18:12 UTC (PR #1 review comment on `specs/05-concurrency-tests.md`)

> Spec 05 requires parallel drops to promote FIFO waitlist entries, but two simultaneous drops may produce a different set of promoted learners than serial drops, depending on lock acquisition order.
>
> The implementation can remain correct as long as lock order determines FIFO promotion order. The spec should explicitly require:
>
> Lock acquisition, rather than process start order, determines interleaving.
> Promotion always uses the current waitlist head after each seat opens.
> Tests assert invariant preservation rather than a process-start-order mapping.

- **AI response / summary:** Added an "Interleaving rules" section to spec 05 with the three requirements, and rewrote tests 3 and 4 to match. Test 3 now asserts the set of promoted learners equals the first two waitlist entries from before the drops, each promoted learner appears in exactly one result, and promoted learners keep their waitlist order in the final `enrolled` list; it no longer says which drop promoted whom. Test 4 adds that `seq` strictly increases along the waitlist. Note: with two seats opening, the promoted set is the same as serial drops (the first two entries); only which drop promoted whom depends on lock order, and the spec now says so.
- **Disposition:** Accepted (the reviewer's three points adopted as written, with the added observation about the promoted set).
- **Verification:** Re-read spec 05 against the review comment and the design's locked flow; nothing executable yet.

## 19. 2026-11-29 18:13 UTC (PR #1 review comment, anchored on `specs/02-core-service.md` line 26 but about spec 03)

> Spec 03 says wrong shapes must raise STATE_CORRUPT, but no validation rules are enumerated.
>
> Add explicit validation for:
>
> enrolled and waitlist arrays.
> Required fields and unique learner IDs.
> nextSeq being a positive integer.
> Waitlist sequence values being positive and consistent.
> Enrolled count never exceeding capacity.
> loadState() should either validate all invariants or document the subset it validates.

- **AI response / summary:** Added a "State validation rules" list to spec 03 and made `loadState` validate all of them (the second option the reviewer offered). Nine rules: plain object; `enrolled` and `waitlist` arrays; required fields and valid learner IDs on every entry; positive integer `nextSeq`; unique learner IDs within and across both lists; waitlist `seq` positive integers, strictly increasing, and below `nextSeq`; enrolled count not above the offering's capacity (read from `offering.json`). The error carries `path` and a `reason` naming the first rule broken. Replaced the single corrupt-file test with a table-driven test covering every rule, plus a valid-state test with gaps in `seq`. The comment's anchor is on spec 02 but its text is about spec 03, so I changed spec 03 and left spec 02 as is.
- **Disposition:** Accepted (all five requested validations adopted; chose full validation over a documented subset because a half-checked state file could still corrupt later operations).
- **Verification:** Checked each rule against the data model in `docs/DESIGN.md` and against what the service writes (promotion leaves `seq` gaps, which rule 7 allows); confirmed every rule has at least one failing-input test case. Nothing executable yet.

## 20. 2026-11-29 18:15 UTC (PR #1 review comment, anchored on `specs/07-support-runbook.md` line 40, about the lock in spec 03)

> Spec 03 proposes deleting a stale lock after checking its mtime. If the lock owner replaces the lock file before deletion, a new owner may lose the lock.
>
> Use an atomic stale-lock takeover strategy or keep an owner token and verify that both the inode/file contents still belong to the stale lock before deleting. This is especially important if Windows and Linux behavior differs.

- **AI response / summary:** Rewrote the lock section of spec 03 with a safe takeover. On a stale lock, the process takes a snapshot (mtime and exact content), then acquires a short-lived guard file, re-reads the lock under the guard, and deletes it only if mtime and content still match the snapshot; then everyone competes again through the atomic `wx` create. Release deletes the lock only if it still holds the caller's own token. Deletes retry briefly on `EPERM`, `EBUSY`, `EACCES` for Windows. Stale guard files expire after 5 seconds. Stated limits are written down (operations must finish within the 30-second stale time; same machine, local disk). Added lock tests 13-17: a lock replaced during takeover survives, two simultaneous takeovers never overlap, stale and fresh guard behavior, no leftover files, and delete retry. `docs/DESIGN.md` section 6 and the test plan updated to match. I used a file-content and mtime comparison rather than inode comparison because inodes are not reliably available on Windows.
- **Disposition:** Accepted (reviewer's second option, owner token plus verification before delete, adopted and strengthened with a guard so the check and delete cannot be interleaved by another takeover). The comment is anchored on spec 07 but is about spec 03, so spec 07 is unchanged.
- **Verification:** Walked through the race the reviewer described (process A snapshots a stale lock, process B takes over and creates a new lock, process A tries to delete) and confirmed A's re-check under the guard sees different content and backs off. Checked that the release race only arises if an operation exceeds the stale time, which is documented. Nothing executable yet; tests 13 and 14 must pass 10 times in a row once implemented.

## 21. 2026-11-29 18:20 UTC

> update the PR description based on the changes done

- **AI response / summary:** Rewrote the description and title of PR #1 so it reflects everything in the PR: `PROMPTS.md`, `docs/DESIGN.md`, `specs/` (01-07 with index), `tasks.md`, and the changes driven by review comments (spec 05 interleaving rules, spec 03 state-file validation and safe stale-lock takeover). It states that the PR is docs only with no implementation code, notes that the mermaid diagrams are not yet rendered and nothing is executable, and lists the next steps (build tasks B1-B11 in a separate PR). The two attribution lines at the top of the body are unchanged.
- **Disposition:** Accepted (user request applied as asked).
- **Verification:** Compared the new description with the files now on the branch and with the log entries 15-20, so every file and every review-driven change is mentioned once; confirmed the body starts with the two required attribution lines.

## 22. 2026-11-29 18:22 UTC

> Are all comments addressed. did you miss anything

- **AI response / summary:** Audited PR #1: 3 review threads (4 inline comments counting my own earlier reply), 0 issue comments, 4 review submissions, all from the owner. Two threads (state-file validation, stale-lock takeover) had been fixed in the files but had no reply on the thread because GitHub refused replies while a review was pending; I posted both replies after the review was submitted and resolved all three threads. Looking for follow-on gaps, I found that spec 07 had not been updated for the new guard file: the reset script and smoke check ignored `state.json.lock.guard`, and the smoke check did not apply the new state validation rules. Fixed spec 07 (reset removes the guard file and refuses on a fresh lock or guard; smoke warns on a stale guard and on an invalid state file; runbook troubleshooting mentions both files; CLI adds the `reason` field for `STATE_CORRUPT`). My earlier reply on the state-validation thread cited the wrong commit; the validation rules landed in commit 0a64689 and were kept in 417792b.
- **Disposition:** Accepted (audit applied; extra spec 07 fixes were not asked for by a reviewer but follow directly from the lock change).
- **Verification:** Listed all review threads, comments, and reviews through the GitHub API and matched each to the commit that changed the spec; re-read spec 07 against specs 03 and 04 and the design after the edit. Nothing executable yet.

## 23. 2026-11-29 18:26 UTC

> ok sure

- **User confirmation:** "ok sure" approves starting build task B1, in reply to the offer to start it after PR #1 merged. Only B1 was started; B2 waits for the user's approval.
- **AI response / summary:** Implemented B1 (spec 01) tests first. Wrote `test/seed.test.js` (3 tests: offering shape and values, six unique learners with valid IDs, erin is the only ineligible learner) and ran it with no data files: all 3 failed. Then added `package.json` (Node >=20, scripts `test` and `start`), `.gitignore` (node_modules, state file, lock and guard files, temp files), `data/offering.json` (`CS201`, capacity 2, prerequisite `CS101`) and `data/learners.json` (alice, bob, carol, dave, erin with no completed courses, frank). Ticked B1 in `tasks.md`. The `start` script points at `src/cli.js`, which does not exist until B4.
- **Disposition:** Accepted (written as specified in spec 01, with two small additions to the tests: they also assert the exact seed values and learner order, because the spec's definition of done says the data must match exactly).
- **Verification:** `npm test` before the data existed: 3 of 3 failed (file not found). After: 3 of 3 passed. Run locally on Node 22.23.5, not Node 20, so the Node 20 run is still to do in CI or on your machine. No other tasks touched.

## 24. 2026-11-29 18:30 UTC

> B2

- **User confirmation:** "B2" approves starting build task B2 (core service), after PR #2 (B1) was merged. Only B2 was started; B3 was not.
- **AI response / summary:** Implemented B2 (spec 02) tests first. Wrote `test/helpers/fakes.js` (in-memory store that counts `saveState` calls, pass-through lock, fixed clock) and `test/core.test.js` (14 tests covering AC1-5 and the in-process part of AC6: capacity, full, duplicates, FIFO promotion, removal of ineligible waitlisted learners at promotion, re-enrollment, invalid and repeated drops, check order, `STATE_CORRUPT`, lock use, and no save on status). Ran them with no service file: the new test file failed to load. Then wrote `src/core/enrollmentService.js` with `enroll`, `drop` and `status` exactly as the spec's check order and result shapes. Ticked B2 in `tasks.md`.
- **Disposition:** Accepted (written as specified). Small additions beyond the spec: test 14 checks that data is loaded inside the lock; messages are short plain sentences (friendlier text is task B6). Later replaced by the TypeScript version after the review in entries 25-27.
- **Verification:** `npm test` before the service existed: new test file failed to load (4 seed tests passed, 1 file failed). After: 18 of 18 passed (3 seed tests, 14 core tests, and 1 for the helper file, which the runner also loads as a test file and which holds no tests). Checked by grep that the service has no `fs`, `process` or `require`. Run locally on Node 22, not Node 20.

## 25. 2026-11-29 18:38 UTC (PR #3 review comment on `src/core/enrollmentService.js`, line 8)

> This file is not following solid principles and class design. Why are we using js instead of ts

- **AI response / summary:** Explained that the service was plain JavaScript because "NodeJs" was read as "no build step, no dependencies", an assumption that should have been asked, and that the single factory function mixed ID validation, eligibility, enroll rules, drop-and-promote rules and error mapping, which breaks single responsibility. Proposed TypeScript plus small classes behind interfaces and asked the user to choose, because the change affects every remaining task.
- **Disposition:** Accepted (the reviewer's criticism was correct on both points).
- **Verification:** None for this step (a question and proposal only); see entries 26 and 27.

## 26. 2026-11-29 18:38 UTC (decision card answer)

> Chose "TypeScript and SOLID classes" on the decision card asking "How should I act on your review comment about TypeScript and SOLID class design?"

- **AI response / summary:** Updated `docs/DESIGN.md` (section 4 now describes the class design and TypeScript rules; header notes Node 22 LTS), `specs/01-scaffold-seed.md` (adds `tsconfig.json`, `typecheck` script, `"type": "module"`), `specs/02-core-service.md` (classes, ports and tests rewritten) and `specs/README.md` (new conventions and a note that specs 03-07 are updated when their task starts). Chose Node 22.18+ so Node can run `.ts` files without a build step; dropped Node 20 because it is end of life.
- **Disposition:** Accepted (user chose option A, my recommendation). Edited my own earlier plan: specs 03-07 were not rewritten yet, to save effort, and are covered by a reading note in the specs index.
- **Verification:** Checked that type stripping works with `node --test` on Node 22.23.5 with a throwaway file before writing the specs; grep for leftover `.js`, `Node 20` and `CommonJS` in the updated files found only the intentionally untouched specs.

## 27. 2026-11-29 18:44 UTC

> ok go ahead

- **User confirmation:** "ok go ahead" approves the class layout and the redo of B2 in TypeScript.
- **AI response / summary:** Redid B2 tests first. New TypeScript tests (`test/seed.test.ts`, `test/helpers/fakes.ts`, `test/core.test.ts` with 14 tests, `test/coreUnits.test.ts` with 6 unit tests for `LearnerIdValidator`, `PrerequisiteEligibilityPolicy`, `Roster` and `WaitlistPromoter`) were run before any class existed: 2 test files failed to load. Then wrote `src/core/` (`types.ts`, `ports.ts`, `EligibilityPolicy.ts`, `LearnerIdValidator`, `PrerequisiteEligibilityPolicy`, `Roster`, `WaitlistPromoter`, `TransactionRunner`, `EnrollHandler`, `DropHandler`, `StatusHandler`, `EnrollmentService`) and `src/composition.ts`, plus `tsconfig.json`, TypeScript `package.json` with pinned dev dependencies and a lockfile. Removed the four JavaScript files.
- **Disposition:** Accepted with one deviation from spec 02 that I noted: the ID format is checked in `EnrollmentService` before the lock is taken (so a bad ID never touches storage), not inside each handler. Spec 02 is to be updated for this with spec 03.
- **Verification:** `npm test`: 24 of 24 passed (3 seed, 14 core, 6 unit, 1 for the helper file that the runner also loads). `npm run typecheck` (`tsc --noEmit`, strict, erasable syntax only): no errors. `grep` found no `node:` imports, `process`, `require` or store imports under `src/core/`. Run on Node 22.23.5.

## 28. 2026-11-29 18:54 UTC (PR #3 comment)

> Fix below comments
>
> Add CI for Node 22.18+ and run npm ci, npm test, and npm run typecheck. This validates the runtime assumptions rather than relying on one local Node 22.23.5 run.
> Fix or test lock-timeout handling by making PassThroughLock/a fake throw LOCK_TIMEOUT directly. The existing test does not currently cover that path.
> Update or consistently reject specs 03–07 so they no longer assume JavaScript, CommonJS, or Node 20. Otherwise implementation of later tasks will have conflicting conventions.
> Clarify/add Roster mutation and promotion edge-case tests, especially capacity handling and multiple free seats.

- **AI response / summary:** (1) Added `.github/workflows/ci.yml`: `npm ci`, `npm test`, `npm run typecheck` on Node 22.18.0 and 22.x, on ubuntu and windows, and a task row B1b in `tasks.md`. (2) Added a `TimeoutLock` fake that throws `LOCK_TIMEOUT` itself and tests 15 and 16 (all three operations return `LOCK_TIMEOUT` and load and save nothing; bad IDs are rejected before the lock). The earlier test 13 only covered a store throwing the code. (3) Updated specs 02 to 07 and the index to TypeScript, ES modules, Node 22.18+ and the class design (spec 03 now names `FileConfigSource`, `FileStateRepository` and `FileLock`; spec 04 wiring; spec 07 smoke check and file list), and fixed spec 02 for the ID check in the service. (4) Added tests 17 to 21 in `test/core.test.ts` and 8 unit tests in `test/coreUnits.test.ts` for `Roster` and `WaitlistPromoter`: several free seats, fewer waiting learners than seats, ineligible learners mid-waitlist, no free seat, capacity raised or lowered in the offering file, `seq` never reused. These exposed a bug: with several free seats `promoted` reported only the last promoted learner. `WaitlistPromoter` now returns every promoted ID, and `DropHandler` reports the earliest as `promoted` and the rest as `alsoPromoted` (only when more than one). Spec 02 documents capacity changes and this result field.
- **Disposition:** Accepted (all four points done). Edited by me: I added Windows to the CI matrix because the design says Windows and Linux are both supported and the file lock tests (B3) depend on that; `alsoPromoted` is my design choice for the multi-seat case and is open to change.
- **Verification:** Tests first: the 9 new multi-seat and promoter tests failed (the lock-timeout test already passed, so it adds coverage rather than a fix). After the fix, 39 of 39 pass locally and `npm run typecheck` is clean. CI on the PR head (7434e93): all four jobs passed (Node 22.18.0 and 22.x, ubuntu and windows). The pushed files were compared byte for byte with the local copies.

## 29. 2026-11-29 19:01 UTC

> create a PR template which takes care of basic necessities like running tests and passing builds on every commit

- **AI response / summary:** Added `.github/PULL_REQUEST_TEMPLATE.md` with a reminder to keep the two attribution lines at the top of the body, a summary with task and spec links, and a checklist: tests written first and seen failing; `npm ci`, `npm test` and `npm run typecheck` pass locally; CI green on every commit; no skipped or loosened tests; spec and task linked with the definition of done met; `tasks.md` ticked; docs and specs updated if behavior changed; `PROMPTS.md` entry for every prompt; no secrets; no generated files (state file, lock files, `*.tmp`, `node_modules/`); scope stays inside the out-of-scope list; plus verification and reviewer-notes sections. Checked the CI triggers: the workflow ran on pull requests and only on pushes to `main`, so a push to a branch without a PR was not checked. Changed `.github/workflows/ci.yml` to run on pushes to any branch, on pull requests and on manual dispatch. The trade-off is that a commit on a PR branch is checked twice (one push run, one pull request run). While reading an earlier PR body to copy the attribution lines I found that PR #2 and PR #3 had been opened without the two lines at the top; I added them to both bodies.
- **Disposition:** Accepted (the request was applied as written). Edited by me: the coordinator's note gave the entry date as 2026-11-30, but the prompt was sent at 2026-11-29 19:01 UTC, so this entry uses the real time.
- **Verification:** The workflow YAML was parsed locally and shows the three triggers. On the commit that added the template, CI ran for both the `push` and the `pull_request` event, and all checks passed (Node 22.18.0 and 22.x, ubuntu and windows, in each of the two runs).

## 30. 2026-11-29 19:02 UTC

> also update the description properly

- **AI response / summary:** Rewrote the PR #3 description using the new template's structure: attribution lines unchanged at the top, summary with task and spec links, what changed (TypeScript and class redo, review fixes, CI, PR template, specs), checklist, verification with the real test and CI results, notes and deviations, and what is next.
- **Disposition:** Accepted (done as asked).
- **Verification:** Compared every number in the description (39 tests, 21 service tests, 14 unit tests, 3 seed tests, CI jobs) with the test output and the check runs, and confirmed the first two lines match the attribution lines of PR #1.

## 31. 2026-11-29 19:03 UTC

> for pr

- **AI response / summary:** The user clarified that entry 30 ("also update the description properly") refers to the PR description. No change to the plan; the PR #3 description rewrite continued.
- **Disposition:** Accepted (clarification only).
- **Verification:** Not applicable (no code or doc change); see entry 30 for the description check.

## 32. 2026-11-29 19:06 UTC

> prompt log u can push all at once thats fine

- **AI response / summary:** Confirmed that `PROMPTS.md` entries can be batched and pushed together with the next change instead of one push per prompt. Entries 31 and 32 were held locally until then.
- **Disposition:** Accepted (user's decision, lowers token cost).
- **Verification:** Not applicable (process decision). The batch push is checked byte for byte against the local file.

## 33. 2026-11-29 19:07 UTC

> ok

- **AI response / summary:** Read as an acknowledgement of the PR #3 merge notice, not as approval to start B3. Asked the user to say "B3" to start it.
- **Disposition:** Not applicable (no AI suggestion applied).
- **Verification:** Not applicable.

## 34. 2026-11-29 19:07 UTC

> B3

- **User confirmation:** "B3" approves starting build task B3 (file store and lock), after PR #3 (B2) was merged. Only B3 was started; B4 was not.
- **AI response / summary:** Implemented B3 (spec 03) tests first, in two chunks. Chunk 1: `test/fileStore.test.ts` (39 tests: empty and round-trip state, no `.tmp` files, valid state with seq gaps, 32 table-driven corrupt-state cases covering validation rules 1-9, config edits re-read between calls, invalid seed files) was run before any code existed and failed to load. Then `src/store/FileConfigSource.ts` and `src/store/FileStateRepository.ts` (full validation, atomic temp-file-then-rename save, state file never modified on corruption). Chunk 2: `test/fileLock.test.ts` (11 tests: spec tests 7-15 and 17, with test 15 split into stale-guard and fresh-guard cases; test 16 is checked by a leftover-file check inside each test) failed to load first, then `src/store/FileLock.ts` (exclusive `wx` lock file with owner token, safe stale-lock takeover under a guard file with re-check, release only if the token still matches, delete retry on `EPERM`, `EBUSY`, `EACCES`). Ticked B3 in `tasks.md`.
- **Disposition:** Accepted (written as specified). Small edits: tests 13 and 15b use a larger `staleMs` or `guardStaleMs` than the spec's example values, because with `staleMs: 100` and `timeoutMs: 300` the replaced lock would itself become stale and be taken over before the timeout, so the expected `LOCK_TIMEOUT` could not happen. The `FileStateRepository` reads `offering.json` through `FileConfigSource` for the capacity rule.
- **Verification:** `npm test` on Node 22.23.5: 89 of 89 pass (50 new tests, 39 from B1-B2). Tests 13 and 14 passed 10 runs in a row. `npm run typecheck` clean. Windows behavior is only checked by CI (windows-latest jobs) on the PR. No real concurrent-process test yet (that is B5).

## 35. 2026-11-29 19:16 UTC

> B4

- **User confirmation:** "B4" approves starting build task B4 (CLI), after PR #4 (B3) was merged. Only B4 was started; B5 was not.
- **AI response / summary:** Implemented B4 (spec 04) tests first. `test/helpers/tempData.ts` (temp data dir with seed copies) and `test/cli.test.ts` (8 tests that run the CLI as a real process: fresh `status`; enroll alice, bob, carol gives `ENROLLED`, `ENROLLED`, `WAITLISTED` with position 1; state persists between processes; `drop alice` promotes carol; a repeated drop gives `NOT_ENROLLED`; `erin` gives `PREREQUISITE_NOT_MET`; missing ID, unknown command and no command give `INVALID_REQUEST` with a usage hint; corrupt `state.json` gives `STATE_CORRUPT` and stays unchanged; missing learners file gives `INTERNAL_ERROR`; unknown learner; no lock or temp files left behind). All 8 failed before `src/cli.ts` existed. Then wrote `src/cli.ts`: reads `ENROLLMENT_DATA_DIR` (default `data/`), wires the file classes through `createEnrollmentService`, prints exactly one JSON line and sets exit code 0 when `ok` is true, else 1. Ticked B4 in `tasks.md`.
- **Disposition:** Accepted (written as specified). Small additions to the spec's test list: tests for a missing learners file, an unknown learner and leftover files; every run asserts that stdout is exactly one JSON line (spec test 9). The spec's list of files mentions `src/composition.ts`, which needed no change.
- **Verification:** `npm test` on Node 22.23.5: 98 of 98 pass (9 new: 8 CLI tests plus the helper file the runner loads). `npm run typecheck` clean. `npm start -- status` prints `{"ok":true,"code":"STATUS",...}`. CI on the PR covers Node 22.18.0 and Windows.

## 36. 2026-11-29 19:21 UTC

> B5

- **User confirmation:** "B5" approves starting build task B5 (concurrency tests), after PR #5 (B4) was merged. Only B5 was started; B6 was not.
- **AI response / summary:** Wrote `test/helpers/runParallel.ts` (`runParallel` starts every CLI command as a child process at the same time and returns the parsed results in input order; `runSequential` for ordered setup; `makeConcurrencyData` creates a temp dir with capacity 2 and learners `u01` to `u12` who all qualify) and `test/concurrency.test.ts` with 4 tests following the spec's interleaving rules (no assertion depends on which process runs first): (1) 10 parallel enrolls give exactly 2 `ENROLLED`, 8 `WAITLISTED` with positions 1 to 8 once each, and the returned positions match the final waitlist; (2) 6 parallel enrolls of the same learner give 1 `ENROLLED` and 5 `ALREADY_ENROLLED`; (3) two parallel drops of the enrolled pair promote exactly the first two waiters, once each, in waitlist order, and the rest of the waitlist is unchanged; (4) 4 enrolls and 2 drops at once keep every invariant (capacity, no duplicates, increasing `seq`, promoted learners came from the starting waitlist and are the earliest waiters). Every test also checks that no lock or temp file is left behind (spec test 5). No production code changed. Ticked B5 in `tasks.md`.
- **Disposition:** Accepted (written as specified). Edits: these tests exercise code that already exists, so they passed on the first run instead of failing first; to show they can detect a real problem, I temporarily disabled the lock acquisition in `FileLock` and re-ran them: tests 1 and 3 failed, which confirms the lock is what keeps them passing. Tests 2 and 4 still passed with the lock disabled in that one run, so they are weaker evidence on their own. The mutation was reverted and is not in the PR.
- **Verification:** `npm test` on Node 22.23.5: 103 of 103 pass (5 new: 4 concurrency tests plus the helper file). The concurrency file passed 10 runs in a row and takes about 2 seconds. `npm run typecheck` clean. CI on the PR covers Windows and Node 22.18.0, where process start-up is slower and lock contention is the likeliest to show a problem.

## 37. 2026-11-29 19:26 UTC

> B6

- **User confirmation:** "B6" approves starting build task B6 (friendly messages and `--help`, sub-task 07a of spec 07), after PR #6 (B5) was merged. Only B6 was started; B7 was not.
- **AI response / summary:** Tests first: `test/messages.test.ts` (exact text of every message template, the optional parts of the `DROPPED` message, no empty message) and `test/support.test.ts` (`--help` and `-h` print plain-text usage and exit 0; no arguments, an unknown command or a missing ID give JSON `INVALID_REQUEST` that mentions `--help`; every result printed by the CLI uses the documented text; `STATE_CORRUPT` names the file and carries a `reason` field; `LOCK_TIMEOUT` names the lock file; an unexpected error gives `INTERNAL_ERROR` with the friendly text). They failed before any code existed. Then wrote `src/core/messages.ts` (one function per message, the only place with message text), made `EnrollHandler`, `DropHandler`, `StatusHandler`, `EnrollmentService` and `TransactionRunner` use it, added `missingPrerequisites` to the eligibility policy (so the message can list the missing courses, and the result gets a `missing` field), added `src/help.ts` and wired `--help` and `-h` into `src/cli.ts`. Updated the exact-result assertions in `test/core.test.ts` to include the new `message` text and added `test/missingPrerequisites.test.ts`. Ticked B6 in `tasks.md`.
- **Disposition:** Accepted (written as specified). Edits and additions: the `missing` field in the `PREREQUISITE_NOT_MET` result and the `reason` field in `STATE_CORRUPT` results are extras the support runbook can use; `reason` is added in `TransactionRunner` (where the result is built) rather than in the CLI; the CLI's own `INVALID_REQUEST` messages (unknown command, missing ID) keep their specific text and add a pointer to `--help`, while the service's invalid-ID message uses the documented template. The four existing `core.test.ts` assertions that compared the whole result had to change because results now carry a `message`.
- **Verification:** `npm test` on Node 22.23.5: 113 of 113 pass; `npm run typecheck` clean; `npm start -- --help` and `npm start -- enroll erin` show the expected output. The pushed files were compared with the local copies with `diff -rq` (no differences apart from this log).

## 38. 2026-11-29 19:40 UTC

> can i pick all 3 at once

- **AI response / summary:** Answered yes: B7, B8 and B9 are independent, so all three can be built together. Recommended one pull request with one commit per task (the project allows one working branch at a time, and each prompt-log push is large), and asked the user to confirm that or choose three separate pull requests built one after another.
- **Disposition:** Accepted (see entry 39 for the user's choice between the two options).
- **Verification:** Not applicable (a question and proposal only).

## 39. 2026-11-29 19:40 UTC (decision card answer)

> Chose "One PR, three commits" on the decision card asking "How should I deliver B7, B8 and B9 together?"

- **User confirmation:** the user chose one pull request with one commit per task for B7 (`npm run demo`), B8 (`npm run smoke`) and B9 (`npm run reset`).
- **AI response / summary:** Built the three tasks in that order, each tests first, each pushed as its own commit on one branch.
  - **B7, `scripts/demo.ts`:** runs the 12 steps of the spec through the real CLI on a temporary copy of the seed data and prints `Step N: ...` and `  -> CODE: message`. It checks the code of each step and the extra facts the spec lists (positions 1 and 2, carol promoted, dave removed, only carol enrolled at the end). On a mismatch it prints which step, the expected and actual result, and exits 1. An environment variable `DEMO_SEED_DIR` lets the test point the demo at a changed seed (capacity 1) to prove the failure path. Tests: `test/demo.test.ts`.
  - **B8, `scripts/smoke.ts`:** seven read-only checks (Node version, seed files valid, folder writable, CLI `status` and enroll/drop on a temporary copy, existing `state.json` validated with the real validation rules, stale lock and guard files), one `PASS`, `WARN` or `FAIL` line each with a `Fix:` hint on a failure, ending with `All checks passed.` or `N check(s) failed.`. Tests: `test/smoke.test.ts` (good setup, default folder, missing learners file, invalid state, valid state, stale lock and guard, recent lock, real state unchanged).
  - **B9, `scripts/reset.ts`:** without `--yes` it lists what it would delete and deletes nothing; with `--yes` it removes `state.json`, the lock file and the guard file; it refuses (exit 1, nothing removed) if the lock is younger than 30 seconds or the guard younger than 5 seconds; with nothing to remove it prints `Nothing to reset.`; an unknown option is rejected. Tests: `test/reset.test.ts`.
  - Also added `demo`, `smoke` and `reset` scripts to `package.json`, added `scripts` to the TypeScript check, a shared test helper `test/helpers/script.ts`, and ticked B7, B8 and B9 in `tasks.md`.
- **Disposition:** Accepted (written as specified). Edits: the tests are in `test/demo.test.ts`, `test/smoke.test.ts` and `test/reset.test.ts` instead of one `test/support.test.ts`, so each commit carries its own tests; a few extra tests beyond the spec (an unknown reset option, a recent lock is not a warning, smoke leaves the real state untouched); the stale-lock `WARN` does not delete anything (the next operation clears it). The runbook (B10) and the README (B11) are not part of this PR.
- **Verification:** `npm test` on Node 22.23.5: 131 of 131 pass (17 new tests across the three files, plus the shared helper file that the runner also loads); `npm run typecheck` clean (now also covering `scripts/`); `npm run demo` ran all 12 steps and printed the finish line; `npm run smoke` printed seven `PASS` lines; before each script existed its tests failed (two or three tests passed only because they assert that something did not happen, which is trivially true when the script does not exist). CI on the PR covers Windows and Node 22.18.0.

## 40. 2026-11-29 19:50 UTC

> B10

- **User confirmation:** "B10" approves starting build task B10 (support runbook, sub-task 07e of spec 07), after PR #8 (B7 to B9) was merged. Only B10 was started.
- **AI response / summary:** Ran the merged tool in a temporary data folder and pasted the real outputs into `docs/SUPPORT_RUNBOOK.md`: help, status, enroll (enrolled, waitlisted, already waitlisted, prerequisite not met, unknown learner, invalid ID), drop (not enrolled, promoted, repeated drop), the state file with a waitlist, reset (dry run and `--yes`), `STATE_CORRUPT` (invalid JSON file), `LOCK_TIMEOUT` (planted lock file), `npm run smoke` and `npm run demo`. The runbook has the 11 sections of the spec. Ticked B10 in `tasks.md`. PR #9.
- **Disposition:** Accepted (written as specified). Edits: the spec says 12 result codes, the code has 13 (`STATUS` counts), so the table lists 13; the link from the README waits for B11; temporary folder paths in the examples are shown as `<data folder>` and `<project>`.
- **Verification:** Every example output is from a real run of the merged code. CI on the PR passed. Spec check 7 (a person following the runbook on a clean machine) has not been done and is still open. This entry was added with the B11 push, not the B10 push (batching approved in entry 32).

## 41. 2026-11-29 19:53 UTC

> B11

- **User confirmation:** "B11" approves starting build task B11 (README, AI-use summary, acceptance-criteria mapping), after PR #9 (B10) was merged.
- **AI response / summary:** Wrote `README.md` (what it is, run commands, seed data, policies P1 to P9, result codes, how to simulate an ineligible learner at promotion, limits, links) and added to the top of this file an AI-use summary and an acceptance-criteria-to-test table. Ticked B11 in `tasks.md`. Added entries 40 and 41. No code changed.
- **Disposition:** Accepted (written as specified). Edits: the README points to the runbook for non-developers; the AI-use summary groups entries by activity instead of listing counts per entry, and says plainly which AI suggestions were rejected (one, entry 8) or edited.
- **Verification:** Spec checks done by hand. (1) `npm ci`, then `enroll alice`, `drop alice`, `status` and `--help` from the README all exit 0 on a temporary data folder. (2) All 13 result codes in the README table were searched for in `src/`; each is present. (3) Every test file named in the acceptance-criteria table exists under `test/`. `npm test`: 131 of 131 pass; `npm run typecheck` clean. Not done: running the README on a clean machine other than this one.
