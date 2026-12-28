# Issue: Add a release script

## Description

Add a release script to Citadel, following the one in Pidgey (`darthjee/pidgey`, `scripts/release.sh`). One command takes the repository from "`main` is ready" to "the tag is pushed":

```
bump version -> release branch -> PR -> wait for CI -> squash merge
             -> wait for CI on main -> tag -> CI deploys
```

The script never deploys by itself: it pushes the tag and CircleCI does the rest, so deploy credentials stay in CI.

### What applies to Citadel

- Only the application is released: one version, no client packages, no registry.
- The version lives in `README.md` (Current Version and Next Release), `backend/package.json` and `frontend/package.json`, already written by `scripts/bump_version.sh`.
- An `X.Y.Z` tag triggers the deploy. Tag pipelines already run the tests and lint again.
- CI passed is proven by the `test` check run succeeding, with every other check and status finished and passing. Only `Codacy*` checks are advisory and ignored by name; anything else (including GitGuardian) must pass.

## Problem

Releasing is manual: bump the version, open and merge a PR, wait for CI and push the tag by hand. It is easy to stop halfway: 0.3.4 was bumped (#198) but never tagged.

## Expected Behavior

### Command line

```
scripts/release.sh --project [X.Y.Z] [--yes] [--dry-run] [--help]
```

- With no arguments it only prints the usage. `--project` without a version releases the README's Next Release. The explicit target flag leaves room for client targets in projects built from this template.
- `--dry-run` stops after the local commit (no push, PR, merge or tag).
- `--yes` skips the confirmations; the help must say this includes the tag, which deploys.
- CI is polled every 30 s, with a 30 min timeout; red checks, conflicts or a closed PR stop early.

### Safety requirements

- `set -euo pipefail`; no arguments only prints the usage.
- Clean tree required (untracked files count); branch created from `origin/main`.
- Confirmation before the merge and before the tag; no input means "no".
- Green requires the named check to have succeeded; a failed query is never green.
- Merge pinned to the head seen green (`--match-head-commit`).
- CI is awaited again on the merge commit, and that commit is the one tagged.
- Tags are never moved or overwritten.
- The manual release is documented.
- Tested with a stubbed `gh` and `git` remote.

### Edge cases

- Stop before changing anything if the version is not `X.Y.Z`, is not greater than the current one, its tag already exists, or the release branch already exists (locally or on `origin`).
- Warn if the README's Current Version has no tag on `origin`. This is the case today: 0.3.4 was bumped (#198) but the latest tag is 0.3.3.
- A tag already on the right commit is skipped; a tag on another commit stops the run.

### Constraints

- Runs on the host with only `bash`, `git` and `gh`; no package manager or language runtime.
- No hard-coded project or repository name, so projects created from this template inherit it unchanged.

## Solution

- `scripts/release.sh` is the entry point (source the parts and run `main`, nothing else), with one concern per file under `scripts/release/`: `args.sh`, `preflight.sh`, `branch.sh`, `pr.sh`, `checks.sh`, `merge.sh`, `main_ci.sh`, `tags.sh`.
- `checks.sh` stays pure (no `gh` call) so it can be tested with sample input.
- All parts are sourced before the first `git checkout`, and the entry point ends with `{ main "$@"; exit; }`.
- Exit codes: `1` general, `2` arguments, `3` CI failed, `4` conflicts, `5` cannot merge or timed out.

### Version bump

- Keep `scripts/bump_version.sh` (same name and usage, usable alone, no split into subfolder for a single target).
- Make it work on both macOS and Linux (it uses `sed -i ''` today, which is macOS only).
- It must run all its checks before writing any file.
- `release.sh` resolves the version first and always passes it explicitly, since running the bump twice without a version bumps twice.

### Testing

- Plain bash tests under `scripts/tests/`, with a stubbed `gh` and a local bare repository as `origin`.
- Run through a new `docker-compose` service and a matching CircleCI job, which the deploy jobs also require.

### Documentation

- New `docs/agents/releasing.md`: how to use the script, how to release by hand, and how to recover a run that stopped halfway (by hand: fix and merge the PR, wait for `main`, tag the merge commit; or close the PR, delete the branch and start over).
- Update `AGENTS.md`, the folder structure doc and the CI checks table in `contributing.md`.

### Alternatives considered

A ready-made tool (such as semantic-release or release-please) was not chosen: porting the Pidgey script keeps the repositories consistent and keeps the confirmation and CI waiting behaviour described above.

### Out of scope

- Resuming an open or merged release PR (can be a follow-up issue).
- Client package releases and waiting on a registry.
- Changes to the deploy jobs themselves.
- Tagging the pending 0.3.4.

## Benefits

- One command from a ready `main` to a pushed tag.
- Only a tested commit is tagged and deployed.
- Projects created from this template inherit the script.
