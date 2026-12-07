# Plan: Rate-limit recover.json

Issue: [115-rate-limit-recover-json.md](../../issues/115-rate-limit-recover-json.md)

## Overview
Add a sliding-window rate limit to `POST /auth/recover.json`. Requests are counted per client IP and, separately, per normalized email, in a new `auth_password_recovery_requests` table. A new `PasswordRecoveryAbuseGuardService` does the counting. When a caller is over the limit, the endpoint still returns `200 { sent: true }`, but it mints no token, sends no email and records no row. All the work belongs to the backend agent.

See [backend.md](backend.md) for the full plan.
