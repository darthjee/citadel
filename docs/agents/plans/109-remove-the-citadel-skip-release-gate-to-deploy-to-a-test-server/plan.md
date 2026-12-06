# Plan: Remove the CITADEL_SKIP_RELEASE gate to deploy to a test server

Issue: [109-remove-the-citadel-skip-release-gate-to-deploy-to-a-test-server.md](../../issues/109-remove-the-citadel-skip-release-gate-to-deploy-to-a-test-server.md)

## Overview
Remove the template-only `CITADEL_SKIP_RELEASE` gate (the `skip_release_if_disabled` CircleCI command and every use of it) and its documentation. Only the `infra` agent has work.

See [infra.md](infra.md) for the full plan.
