# Plan: Move auth source files into areas: device-authorization, organization

Issue: [176-move-auth-source-files-into-areas-device-authorization-organization.md](../../issues/176-move-auth-source-files-into-areas-device-authorization-organization.md)

## Overview
Move the last 9 flat files of `backend/src/auth/` into `device-authorization/` and `organization/` with `git mv`, then update every import and doc path that cites them. Pure move, no behaviour change. The `backend` agent owns all of it, including the docs, as in the earlier sub-issues of #172.

See [backend.md](backend.md) for the full plan.
