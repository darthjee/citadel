# Plan: Add a release script

Issue: [202-add-a-release-script.md](../issues/202-add-a-release-script.md)

## Overview
Port Pidgey's release script, cut down to a single target (the project): `scripts/release.sh` with one file per concern, a portable `bump_version.sh`, shell tests run in Docker and CircleCI, and a releasing runbook.

See [infra.md](infra.md) for the full plan.
