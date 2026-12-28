# Prepare the release branch
Entry point: `set -euo pipefail`, source every part before any checkout, `main` only orchestrates, last line `{ main "$@"; exit; }`. Each part has a header comment naming the globals it reads and sets and the functions it uses.

- `args.sh`: `--project [X.Y.Z]`, `--yes`, `--dry-run`, `--help`. No arguments prints the usage and exits 0. Bad input exits 2. The help says `--yes` includes the tag, which deploys.
- `preflight.sh`: clean tree (untracked files count), `gh` present, `git fetch --prune --tags origin`.
- `branch.sh`: detach at `origin/main`, resolve the version from it, then stop before any change if it is not `X.Y.Z`, not greater than the Current Version (numeric compare per field), already tagged, or `release/project-X.Y.Z` exists locally or on `origin`. Warn if the Current Version has no tag on `origin`. Create the branch from `origin/main`, run the bump with the explicit version, commit, stop if nothing changed. On `--dry-run` exit here; otherwise push.

## Files to Change
- `scripts/release.sh` — new entry point.
- `scripts/release/args.sh`, `preflight.sh`, `branch.sh` — new.
