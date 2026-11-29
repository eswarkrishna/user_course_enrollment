# Specs index

Spec-driven development: each task has one spec. For every spec, write the listed tests first, see them fail, then implement until they pass. Policies come from `docs/DESIGN.md` (P1-P9); if a spec and the design disagree, stop and ask.

| # | Spec | Depends on | Delivers |
|---|------|-----------|----------|
| 01 | [Scaffold and seed data](01-scaffold-seed.md) | none | `package.json`, seed data, test runner wiring |
| 02 | [Core service](02-core-service.md) | 01 | enroll, drop, status rules (no files) |
| 03 | [File store and lock](03-file-store-lock.md) | 01 | atomic state file, learners/offering readers, exclusive lock |
| 04 | [CLI](04-cli.md) | 02, 03 | `enroll`, `drop`, `status` commands |
| 05 | [Concurrency tests](05-concurrency-tests.md) | 04 | multi-process tests |
| 07 | [Support runbook, demo, smoke test, friendly output](07-support-runbook.md) | 04 | `--help`, plain-language messages, `npm run demo/smoke/reset`, support runbook |
| 06 | [README and AI-use log](06-readme-ai-log.md) | 01-05, 07 | user docs, final AI-use record |

Order: 01, then 02 and 03 (independent of each other), then 04, 05, 07, and 06 last. (Spec 07 keeps its number so earlier references stay valid; it is built before 06.)

## Conventions for every spec

- Node 20 LTS, CommonJS, no runtime dependencies, tests with `node:test` and `node:assert/strict`.
- Layout: `src/core/`, `src/store/`, `src/cli.js`, `scripts/`, `test/`, `data/`.
- One commit per spec (or smaller). Implementation goes in a separate PR from the docs PR.
- All results are plain objects `{ ok, code, message, ...details }`. Errors never throw to the caller of the service; they return `ok: false` results.
- After each spec, append an entry to `PROMPTS.md` (prompt, AI summary, accepted/edited/rejected, verification).
- Out of scope everywhere: see `docs/DESIGN.md` section 11.

## Acceptance criteria coverage

| AC | Covered by |
|----|-----------|
| 1 enroll with capacity and prerequisites | 02 |
| 2 waitlist once, no duplicates | 02, 05 |
| 3 drop promotes earliest eligible | 02, 05 |
| 4 ineligible handling applied consistently | 02 |
| 5 invalid and repeated requests are safe, results are clear | 02, 03, 04, 07 |
| 6 required test coverage and concurrency test | 02, 03, 05, 07 |
| 7 AI use recorded | 06 and every entry in `PROMPTS.md` |

Extra requirement from the user (prompt 16): a support person can run the project with minimal help, covered by spec 07.
