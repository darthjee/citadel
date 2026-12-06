# Plan: Equalise recover.json response time to prevent email enumeration

Issue: [113-equalise-recover-json-response-time-to-prevent-email-enumeration.md](../../issues/113-equalise-recover-json-response-time-to-prevent-email-enumeration.md)

## Overview
Move password-reset token issuance and the `password-recovery.requested` event out of the
`POST /auth/recover.json` request path. They run in a detached, deferred task, so every email
(approved, pending, denied, unknown) gets the same request-path work and response time. Then
update the specs and the docs that list the timing gap as an accepted risk. All the work sits in
the backend agent's scope.

See [backend.md](backend.md) for the full plan.
