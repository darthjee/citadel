# Plan: Split mail.service.spec.ts and run the final size scan

Issue: [90-split-mail-service-spec-ts-and-run-the-final-size-scan.md](../../issues/90-split-mail-service-spec-ts-and-run-the-final-size-scan.md)

## Overview
Split `backend/src/mail/tests/mail.service.spec.ts` (17568 B) into five behaviour-scoped spec files over a new `mail/tests/support/mail-service.ts` module, document the module in `backend.md`, then run the final size scan of Epic #78. Test names and `mail.service.ts` coverage stay unchanged. The `backend` agent owns all of the work.

See [backend.md](backend.md) for the full plan.
