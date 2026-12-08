# Plan: Bring the oversized auth spec files under the 300-line ceiling

Issue: [130-bring-the-oversized-auth-spec-files-under-the-300-line-ceiling.md](../../issues/130-bring-the-oversized-auth-spec-files-under-the-300-line-ceiling.md)

## Overview
Split `auth-cleanup.service.spec.ts` (373 lines) and `auth.controller.recovery.e2e-spec.ts`
(300 lines) into smaller, focused specs backed by shared test-support helpers, so every file ends
strictly below 300 lines with no loss of tests. Then re-enable ESLint's `max-lines` (warn at 300)
for backend spec files so the ceiling stays visible.

See [backend.md](backend.md) for the full plan.
