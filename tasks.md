# Tasks

All tasks for the course enrollment project, in build order. Update the checkbox when a task is done (`[x]`). Specs live in [`specs/`](specs/README.md); policies in [`docs/DESIGN.md`](docs/DESIGN.md). AC = the user's acceptance criteria 1-7.

## Part A: Planning and documentation (done)

| ID | Task | Spec / document | Depends on | Status | AC |
|----|------|-----------------|-----------|--------|----|
| A1 | Record every prompt in `PROMPTS.md` and keep it current | [PROMPTS.md](PROMPTS.md) | none | [x] | 7 |
| A2 | Clarify the problem, policies, and acceptance criteria with the user | `PROMPTS.md` entries 4-8 | A1 | [x] | 1-7 |
| A3 | Write the high-level design (use cases, policies, data model, locked flow, test plan) | [docs/DESIGN.md](docs/DESIGN.md) | A2 | [x] | 1-6 |
| A4 | Check design against scope boundaries and review it (product, architect, project manager); apply findings | [docs/DESIGN.md](docs/DESIGN.md) sections 1-11 | A3 | [x] | 4, 5, 6 |
| A5 | Split the work into tasks and write one spec per task | [specs/README.md](specs/README.md) | A4 | [x] | 1-7 |
| A6 | Open the docs PR (#1) with design, specs, prompt log, and this task list | PR #1 | A5 | [x] | 7 |

## Part B: Implementation (separate PR, tests first for every task)

| ID | Task | Spec | Depends on | Status | AC |
|----|------|------|-----------|--------|----|
| B1 | Scaffold, test runner, and synthetic seed data | [01](specs/01-scaffold-seed.md) | A6 | [x] | 6 |
| B1b | CI on Node 22.18.0 and latest 22.x (Linux and Windows): `npm ci`, `npm test`, `npm run typecheck` | `.github/workflows/ci.yml` | B1 | [x] | 6 |
| B2 | Core service: enroll, drop, status rules with in-memory fakes | [02](specs/02-core-service.md) | B1 | [x] | 1, 2, 3, 4, 5, 6 |
| B3 | File store (atomic state file) and exclusive file lock | [03](specs/03-file-store-lock.md) | B1 | [x] | 5, 6 |
| B4 | CLI: `enroll`, `drop`, `status` | [04](specs/04-cli.md) | B2, B3 | [ ] | 1-5, 6 |
| B5 | Concurrency tests with parallel child processes | [05](specs/05-concurrency-tests.md) | B4 | [ ] | 2, 3, 5, 6 |
| B6 | Friendly messages for every result code and `--help` (07a) | [07](specs/07-support-runbook.md) | B2, B3, B4 | [ ] | 5, 6 |
| B7 | `npm run demo`: self-checking 12-step walkthrough (07b) | [07](specs/07-support-runbook.md) | B4, B6 | [ ] | 5, 6 |
| B8 | `npm run smoke`: install health check with fix hints (07c) | [07](specs/07-support-runbook.md) | B4 | [ ] | 6 |
| B9 | `npm run reset`: guarded state reset (07d) | [07](specs/07-support-runbook.md) | B3 | [ ] | 6 |
| B10 | Support runbook with real example outputs and troubleshooting (07e) | [07](specs/07-support-runbook.md) | B6, B7, B8, B9 | [ ] | 5 |
| B11 | README, final AI-use summary, and AC-to-test mapping | [06](specs/06-readme-ai-log.md) | B5, B10 | [ ] | 7 |

## Order and parallel work

1. B1.
2. B2 and B3 can run in parallel.
3. B4.
4. B5, B6, B8, B9 can run in parallel after B4 (B9 only needs B3). B7 follows B6.
5. B10 after B6-B9.
6. B11 last.

## Definition of done for the project

- Every Part B task is checked off and its spec's definition of done is met.
- `npm test` passes on Node 22.18+, including the concurrency tests.
- `npm run smoke` and `npm run demo` pass from a clean clone.
- `PROMPTS.md` has every prompt, with AI response, accepted/edited/rejected, and real verification for each implementation task.
