# Spec 01: Scaffold and seed data

## Goal
A runnable Node project with the test runner wired up and the synthetic seed data in place.

## Scope
- `package.json`: name `course-enrollment`, `"engines": {"node": ">=20"}`, scripts `"test": "node --test"` and `"start": "node src/cli.js"`, no dependencies.
- `.gitignore`: `node_modules/`, `data/state.json`, `data/state.json.lock`, `*.tmp`.
- `data/offering.json`: `{ "courseId": "CS201", "capacity": 2, "prerequisites": ["CS101"] }`.
- `data/learners.json`: array of `{ "learnerId", "completedCourses": [] }` with exactly these six:
  - `alice` [`CS101`], `bob` [`CS101`, `MATH101`], `carol` [`CS101`], `dave` [`CS101`], `erin` [] (ineligible), `frank` [`CS101`].
- Empty folders are created by the files that go in them (`src/core`, `src/store`, `test`).

## Non-goals
No service code, no CLI, no state file (it is created later on first write).

## Test cases (write first) in `test/seed.test.js`
1. `offering.json` has string `courseId`, integer `capacity` >= 1, and `prerequisites` as an array of strings.
2. `learners.json` is an array of 6 entries with unique non-empty `learnerId` values matching `/^[A-Za-z0-9_-]+$/`.
3. At least one learner meets all prerequisites and at least one does not (`erin`).
4. `npm test` runs and passes.

## Acceptance criteria
Supports AC 6 (test runner exists). Seed data satisfies design P2.

## Files to touch
`package.json`, `.gitignore`, `data/offering.json`, `data/learners.json`, `test/seed.test.js`.

## Definition of done
`npm test` passes on Node 20; the three data files match the values above exactly; nothing else added.
