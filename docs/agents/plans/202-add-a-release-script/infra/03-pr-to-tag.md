# PR, CI waits, merge and tag
- `pr.sh`: open the PR into `main`, poll every 30 s for up to 30 min. Stop on a closed PR (5), conflicts (4) or a red check (3). A failed query is retried, never green.
- `checks.sh`: pure classification (no `gh`), plus the `stop` helper. Green needs a successful check run named `test` and every other check run and status finished and passing (`SUCCESS`, `NEUTRAL`, `SKIPPED`). Ignore only `Codacy*`.
- `merge.sh`: confirm (no input means no), `gh pr merge --squash --match-head-commit <sha>`, read the merge commit from GitHub.
- `main_ci.sh`: wait for the check runs and statuses of that commit with the same classification.
- `tags.sh`: tag the merge commit. A failed tag listing stops; a tag on another commit stops; a tag already on the right commit is skipped; confirm; `git push --no-follow-tags origin refs/tags/X.Y.Z`.
- Exit codes: `1` general, `2` arguments, `3` CI failed, `4` conflicts, `5` cannot merge or timed out. Print the reason and the PR URL.

## Files to Change
- `scripts/release/pr.sh`, `checks.sh`, `merge.sh`, `main_ci.sh`, `tags.sh` — new.
- `scripts/release.sh` — source and call them.
