# Releasing

A release is an `X.Y.Z` tag on a tested commit of `main`: the tag pipeline in CircleCI builds and
deploys it (see [Architecture — Infra](architecture/infra.md)). Deploy credentials stay in CI;
`scripts/release.sh` only takes the repository from "`main` is ready" to "the tag is pushed":

```
bump version -> release branch -> PR -> wait for CI -> squash merge
             -> wait for CI on main -> tag -> CI deploys
```

## Requirements

- `bash`, `git` and `gh` (authenticated, allowed to merge into `main` and push tags). The script
  runs on the host and needs no package manager or language runtime.
- A clean working tree (untracked files count).

## Usage

```bash
scripts/release.sh --project            # releases the README's "Next Release"
scripts/release.sh --project 1.2.3      # releases an explicit version
scripts/release.sh --project --dry-run  # stops after the local commit
scripts/release.sh --help
```

With no arguments it only prints the usage.

| Option | Effect |
|--------|--------|
| `--project [X.Y.Z]` | Releases the application (required) |
| `--yes` | Skips both confirmations: the merge **and the tag, which deploys** |
| `--dry-run` | Creates the release branch and commit locally; no push, PR, merge or tag |

The release branch `release/project-X.Y.Z` is created from `origin/main` and left checked out.
The version is written by `scripts/bump_version.sh` (README, `backend/package.json` and
`frontend/package.json`).

### What stops a run before anything changes

The version is not `X.Y.Z` or not greater than the README's Current Version, its tag already
exists, or the release branch already exists (locally or on `origin`). A Current Version with no
tag on `origin` only prints a warning.

A `--dry-run` leaves the local branch behind; delete it before the real run.

### When CI counts as passed

Both for the PR and for the merge commit on `main`:

- the `test` check run succeeded;
- every other check run and commit status finished and passed (success, neutral or skipped);
- only checks whose name starts with `Codacy` are ignored.

A failed query is retried and never read as passed. CI is polled every 30 s for up to 30 min
(`RELEASE_POLL_INTERVAL` and `RELEASE_POLL_TIMEOUT`, in seconds, override both).

The merge is pinned to the head commit seen green, the merge commit is the one tagged, and a tag
is never moved or overwritten.

### Exit codes

| Code | Meaning |
|------|---------|
| `1` | General failure, or a confirmation refused (no input means "no") |
| `2` | Bad arguments |
| `3` | CI failed |
| `4` | The PR has conflicts |
| `5` | The PR cannot be merged or was closed, or a wait timed out |

## Releasing by hand

```bash
git fetch --prune --tags origin
git checkout -b release/project-X.Y.Z origin/main
scripts/bump_version.sh X.Y.Z          # always pass the version
git commit -am "Release project X.Y.Z"
git push -u origin release/project-X.Y.Z
gh pr create --base main --title "Release X.Y.Z" --body "- project X.Y.Z"
```

Then:

1. Wait for CI on the PR and squash merge it.
2. Find the merge commit: `gh pr view <pr> --json mergeCommit --jq .mergeCommit.oid`.
3. Wait for CI on that commit of `main`.
4. Tag it and push the tag, which deploys:

```bash
git fetch origin
git tag X.Y.Z <merge-commit>
git push --no-follow-tags origin refs/tags/X.Y.Z
```

`scripts/bump_version.sh` without a version takes the README's Next Release, so running it twice
that way bumps twice.

## Recovering a run that stopped halfway

The script does not resume a run: running it again stops on the existing branch or version.
Finish by hand, according to where it stopped.

| Stopped | Recovery |
|---------|----------|
| Before the push (dry run, failed bump or commit) | `git checkout main`, `git branch -D release/project-X.Y.Z`, start over |
| After the push, PR not merged | Fix and merge the PR, wait for `main`, tag the merge commit; or close the PR, delete the branch and start over |
| After the merge, before the tag | Wait for `main`, tag the merge commit |
| At the tag push | Push the tag again (step 4 above) |

To delete the release branch and start over:

```bash
git checkout main
git branch -D release/project-X.Y.Z
git push origin --delete release/project-X.Y.Z   # only if it was pushed
```

If CI fails on the merge commit, do not tag it. Re-run the job if the failure is flaky; otherwise
fix `main` through a PR and tag the fixed commit once it is green.

If the tag pipeline fails, re-run it in CircleCI. Do not move or delete a pushed tag.

## Testing the scripts

The tests (`scripts/tests/`) stub `gh` and use a local bare repository as `origin`:

```bash
docker-compose run --rm scripts_tests
```
