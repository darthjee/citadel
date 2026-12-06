# Infra Plan: Remove the CITADEL_SKIP_RELEASE gate to deploy to a test server

Main plan: [plan.md](plan.md)

## Overview
The CircleCI project of the template repo sets `CITADEL_SKIP_RELEASE=true`, making every release-type job halt green via the `skip_release_if_disabled` command. Remove the command, all its uses and every doc reference, so semver tags on the template run the real release chain. No change to triggers, job graph or deploy scripts.

## Context
- `.circleci/config.yml` defines `skip_release_if_disabled` (the `commands:` block) and calls it as the first step of `release-image`, `build-and-release`, `upload_proxy_files`, `copy_proxy_configuration`, `upload_extension`, `upload_fe_files` and `release`.
- Comments mentioning the gate: above the command, in the `jobs:` header comment, and above `release-image`.
- Docs: `docs/agents/architecture/infra.md` ("Template-only skip" paragraph) and `docs/agents/environment-variables.md` §4 (intro note and the `CITADEL_SKIP_RELEASE` row).
- `bin/image.sh` and `scripts/init_project.sh` do not reference the variable (init_project.sh only mentions the template name), so they stay untouched.

## Implementation Steps

### Step 1 — Remove the gate from `.circleci/config.yml`
- Delete the `skip_release_if_disabled` command and its comment block.
- Remove the `- skip_release_if_disabled` step from the 7 jobs listed above.
- Reword the `jobs:` header comment and the `release-image` comment so they no longer mention `CITADEL_SKIP_RELEASE`/`skip_release_if_disabled` (keep the `FORCE_IMAGE_BUILD` / `skip_if_not_tag` / `skip_if_unchanged` explanation).
- Validate: `docker-compose run --rm circleci config validate`.

### Step 2 — Update the docs
- `docs/agents/architecture/infra.md`: remove the "Template-only skip" paragraph, including the consequence about image releases being skipped and the "unset the flag" advice; fix any remaining sentence that implies the template skips releases.
- `docs/agents/environment-variables.md` §4: remove the `CITADEL_SKIP_RELEASE` row; update the intro note (currently says no Render service or SSH deploy host exists yet) to say the template's own CircleCI project points these variables at a test Render service and SSH host, and that derived projects point them at their own servers.
- Final check: `grep -rn "CITADEL_SKIP_RELEASE\|skip_release_if_disabled" --exclude-dir=.git --exclude-dir=node_modules .` returns only the issue and plan files under `docs/agents/issues` and `docs/agents/plans`.

## Files to Change
- `.circleci/config.yml` — remove the command, its 7 uses and the related comments.
- `docs/agents/architecture/infra.md` — remove the "Template-only skip" paragraph.
- `docs/agents/environment-variables.md` — remove the variable's row and update the §4 intro note.

## CI Checks
- `.circleci/config.yml`: `docker-compose run --rm circleci config validate` (validation only; the release jobs run in CI on semver tags).

## Notes
- Manual prerequisites outside the PR: provision the test Render service and SSH host, set the CircleCI variables, then delete `CITADEL_SKIP_RELEASE` from the CircleCI project settings.
- Until those exist, tag pushes on the template fail; no guard is added. Existing tags (`0.0.1`, `0.1.0`) are not re-run.
- If image guards would skip a needed publish on the first tag, `FORCE_IMAGE_BUILD` is set manually in CircleCI; no code change. Check that the `0.1.0` image version exists on Docker Hub for the `BASE_VERSION` Render pulls.
