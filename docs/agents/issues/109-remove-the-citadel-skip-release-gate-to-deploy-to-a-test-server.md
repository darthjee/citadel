# Issue: Remove the CITADEL_SKIP_RELEASE gate to deploy to a test server

## Description
The template repo's CircleCI project sets `CITADEL_SKIP_RELEASE=true`, which makes every release-type job (`release-image`, `build-and-release`, `upload_*`, `copy_proxy_configuration`, `release`) halt green through the `skip_release_if_disabled` command in `.circleci/config.yml`. We want the template's own tags to deploy to a test server used to test changes, so the gate must go.

## Problem
- With the gate, the template never deploys and never publishes its base images, so there is no way to test changes in a running environment.
- The gate is template-only code that derived projects carry but never use.
- A skipped release looks green in CircleCI, hiding that nothing shipped.

## Expected Behavior
- No reference to `CITADEL_SKIP_RELEASE` or `skip_release_if_disabled` remains in the repo.
- A semver tag push on the template runs the real release chain, exactly as on any derived project.
- Derived projects behave as before (they never set the variable).

## Solution
Remove the gate completely: no deprecation period and no replacement flag.

**In scope**
- Remove the `skip_release_if_disabled` command, every use of it and the related comments (including the `release-image` note about `FORCE_IMAGE_BUILD`) from `.circleci/config.yml`.
- Remove the "Template-only skip" paragraph from `docs/agents/architecture/infra.md`.
- Remove the `CITADEL_SKIP_RELEASE` row from `docs/agents/environment-variables.md` and update that section's note about the missing Render service / SSH host once the test server exists.

**Out of scope**
- Provisioning the test server (Render service, SSH host, CircleCI variables).
- Changing release triggers (semver tags only), the job graph or deploy scripts.

**Test server design:** no pipeline change. The test server is wired purely through CircleCI project variables (`RENDER_API_KEY`, `RENDER_SERVICE_NAME`, `SSH_*`, `SSH_REMOTE_DIR`, `SSH_REMOTE_TEMP_DIR`, ... see `docs/agents/environment-variables.md` §4) pointing at the test Render service and SSH host. Derived projects point the same variables at their own servers.

**Alternatives considered**
- Keep the gate and just unset it in CircleCI: rejected, leaves dead template-only code.
- Split the gate into images vs deployment: rejected, extra flag for a need that disappears with the test server.

**Backward compatibility**
- Derived projects: unaffected.
- Template repo: every semver tag now runs the real release chain and fails until the test server and its CircleCI variables exist. Existing tags (`0.0.1`, `0.1.0`) are not re-run. No extra guard is added.

**Image publishing:** no change needed. The `release-image` matrix already publishes all four base images (including `production_citadel_placeholder-base`, amd64 and arm64) on tag builds, and `build-and-release` requires both production jobs before updating the Render branch and deploying. Render builds `dockerfiles/production_citadel_placeholder/Dockerfile`, which is `FROM darthjee/production_citadel_placeholder-base:${BASE_VERSION}`. To verify on the first tag: `bin/image.sh` skips publishing when nothing changed under `dockerfiles/base/` or `bin/image.sh` since the previous tag (the user will set `FORCE_IMAGE_BUILD` manually in CircleCI if needed, no code change), and the `version` file's `0.1.0` must exist on Docker Hub for the version Render pulls (`BASE_VERSION`).

**Manual prerequisites (outside the PR)**
- Provision the test Render service and SSH host and set the CircleCI variables.
- After merging, delete `CITADEL_SKIP_RELEASE` from the CircleCI project settings (a leftover value has no effect).

**Testing**
- `docker-compose run --rm circleci config validate` (and `config process` to inspect the expanded jobs).
- `grep -rn CITADEL_SKIP_RELEASE` (excluding `.git` and `node_modules`) returns nothing.
- Real verification: the first semver tag pushed once the prerequisites exist goes green end to end.

**Security:** release jobs stay tag-only, so forked PRs and branch pushes never receive deploy secrets. The test server should use its own credentials and data, separate from production, since the deploy variables now take effect for the template repo.

## Benefits
- Changes to the template can be tested on a real test server.
- Less dead template-only code and one less variable to explain.
- A green release pipeline now means something actually shipped.
