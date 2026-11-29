<!--
Keep the two attribution lines at the very top of the PR body (the `claude-projects-attribution` comment and the `_Requested by ..._` line), and the generated-with and session link lines at the bottom. Delete this comment when you fill the template in.
-->

## Summary
<!-- What changed and why, in two or three sentences. -->

Task: <!-- ID from `tasks.md`, for example B3 -->
Spec: <!-- link to the file in `specs/` -->

## Checklist

### Tests and build (on every commit)
- [ ] Tests were written first and I saw them fail before the code existed.
- [ ] `npm ci`, `npm test` and `npm run typecheck` pass locally.
- [ ] CI is green on every commit in this PR, not only the last one.
- [ ] No test was skipped, disabled or loosened to get green.

### Spec and task
- [ ] The task and spec are linked above, and the spec's definition of done is met.
- [ ] `tasks.md` is ticked for the tasks this PR finishes.
- [ ] `docs/` and `specs/` are updated if behavior, result codes or conventions changed.

### AI-use log
- [ ] `PROMPTS.md` has an entry for every prompt behind this PR: the prompt verbatim, the AI response, accepted, edited or rejected, and how it was verified.

### Hygiene
- [ ] No secrets or credentials are committed.
- [ ] No generated files are committed (`data/state.json`, lock files, `*.tmp`, `node_modules/`).
- [ ] The change stays inside the task and the out-of-scope list in `docs/DESIGN.md` section 11.

## Verification
<!-- Real results only: commands run, test counts, Node version, link to the CI run. -->

## Notes for the reviewer
<!-- Deviations from the spec, open questions, risks. Write "None" if there are none. -->
