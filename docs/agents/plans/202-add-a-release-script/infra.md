# Infra Plan: Add a release script

Main plan: [plan.md](plan.md)

## Overview
Add `scripts/release.sh --project [X.Y.Z]`, which bumps, opens the release PR, waits for CI, squash merges, waits for CI on `main` and pushes the `X.Y.Z` tag that CircleCI deploys.

## Context
The reference is `darthjee/pidgey` (`scripts/release.sh` and `scripts/release/`). Leave out its client targets, `summary.sh`, `resume.sh`, `resume_merged.sh` and `publish_wait.sh`. The issue holds the full behaviour and safety requirements.

## Steps

- [01 — Make the version bump portable and safe](infra/01-version-bump.md)
- [02 — Prepare the release branch](infra/02-release-branch.md)
- [03 — PR, CI waits, merge and tag](infra/03-pr-to-tag.md)
- [04 — Tests, compose service and CI job](infra/04-tests.md)
- [05 — Document releasing](infra/05-docs.md)

## CI Checks
- `scripts/`: `docker-compose run --rm scripts_tests` (CI job: `scripts_tests`, new)
- `.circleci/`: `docker-compose run --rm circleci config validate`

## Notes
- Scripts run on the host's bash, which is 3.2 on macOS: no associative arrays, `mapfile` or `${var^^}`.
- Only `bash`, `git`, `gh` and basic POSIX tools: no `jq`, `perl`, `node` or `yarn` (use `gh --jq`).
- No hard-coded repository or project name (use `gh`'s `{owner}/{repo}`), so template-derived projects inherit the scripts.
- Do not run a real release, and do not tag the pending 0.3.4.
