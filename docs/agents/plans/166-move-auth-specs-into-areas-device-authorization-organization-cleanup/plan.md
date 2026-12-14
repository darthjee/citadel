# Plan: Move auth specs into areas: device-authorization, organization, cleanup

Issue: [166-move-auth-specs-into-areas-device-authorization-organization-cleanup.md](../../issues/166-move-auth-specs-into-areas-device-authorization-organization-cleanup.md)

## Overview

Move the last 23 flat specs in `backend/tests/auth/` into `device-authorization/`, `organization/` and `cleanup/`. Rewrite only their relative import prefixes and update the two docs that cite the old paths. This is a pure move, verified against a baseline taken on `main`.

See [backend.md](backend.md) for the full plan.
