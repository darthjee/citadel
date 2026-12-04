# Plan: Pidgey: email method and redacted failure mapping

Issue: [61-pidgey-email-method-and-redacted-failure-mapping.md](../../issues/61-pidgey-email-method-and-redacted-failure-mapping.md)

## Overview

Add `PidgeyEmailMethod`, the second `EmailMethod` implementation, backed by `pidgey-client`. It forwards only `to`, `subject`, `text` and `html`, resolves `{}`, throws `mail: pidgey method is not configured` for a `null` client, and re-throws every failure as a fresh `Error` carrying only a code-shaped `code` (else `UNKNOWN`), the HTTP status and `possiblySent`. The same PR corrects `mail-changes.md` and `pidgey-module.md`.

See [backend.md](backend.md) for the full plan.
