# Document the support module
In `docs/agents/architecture/backend.md`, after the "Shared todo test modules" bullet, add a "Shared mail test modules" (`mail/tests/support/`) bullet in the same style. Say that it registers no jest hooks at import time, and list `mail-service.ts`: the mail configs, send/template params, the `entryPoints` matrix and `buildMailService()`, a `MailService` over fresh `deliver`/`logger` mocks.

## Files to Change
- `docs/agents/architecture/backend.md`: add the mail support module to the support inventory.
