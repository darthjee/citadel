# Document releasing
Write the runbook: using the script, releasing by hand, and recovering a run that stopped halfway (fix and merge the PR, wait for `main`, tag the merge commit; or close the PR, delete the release branch and start over). Keep it under 300 lines. Bump the `Last updated` date in `AGENTS.md`.

## Files to Change
- `docs/agents/releasing.md` — new.
- `AGENTS.md`, `docs/agents/summary.md`, `docs/agents/index.md` — link it.
- `docs/agents/folder-structure.md` — new scripts and tests.
- `docs/agents/contributing.md` — CI checks table row for `scripts/`.
- `docs/agents/architecture/infra.md` — the new job.
