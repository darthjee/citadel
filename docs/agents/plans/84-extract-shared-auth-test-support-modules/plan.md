# Plan: Extract shared auth test support modules

Issue: [84-extract-shared-auth-test-support-modules.md](../../issues/84-extract-shared-auth-test-support-modules.md)

## Overview

Extract duplicated setup from the auth unit and e2e specs into modules under `backend/src/auth/tests/support/`, and rewire the existing specs to import them. No test moves between files and no test is renamed. The work is entirely in backend test code, plus the support inventory in `docs/agents/architecture/backend.md`.

See [backend.md](backend.md) for the full plan.
