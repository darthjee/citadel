# Backend Plan: Equalise recover.json response time to prevent email enumeration

Main plan: [plan.md](plan.md)

## Overview
`PasswordResetService#recover` currently awaits `issueToken(user)` (one DB `INSERT`) before the
controller answers, but only for approved/pending users. That makes the response time an
enumeration oracle, and a failed `INSERT` gives a `500` on that path only. After this change,
`recover()` does only the user lookup and the log lines on every path. For approved/pending
users it schedules token issuance and the event emit with `setImmediate`, in a task that catches
and logs its own errors. The response body, status, API and schema do not change.

## Context
- Dummy work (`compareOrDummy`-style), padding to a floor and a job queue were all considered and
  rejected in the issue. Deferral is the decided approach.
- Out of scope: other auth endpoints (already equalised, or not email-keyed), and rate limiting
  (#115).
- Tests assert the work done, never wall-clock timing.

## Steps

- [01 — Defer token issuance in PasswordResetService#recover](backend/01-defer-token-issuance.md)
- [02 — Update the recover unit specs](backend/02-update-unit-specs.md)
- [03 — Update the recovery e2e specs](backend/03-update-e2e-specs.md)
- [04 — Update the docs](backend/04-update-docs.md)

## CI Checks
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes
- Every `docker-compose` service name above comes from `AGENTS.md`. Check `docker-compose.yml`
  if the backend test service is named differently.
- Keep `password-reset.service.ts` and the spec files under the 300-line ceiling (the service is
  173 lines today).
- E2E apps are closed in `afterEach`. A deferred task that outlives its test must not throw
  unhandled. Its own `catch` covers this, but flush the deferred work before asserting in every
  test that triggers it, so nothing leaks into the next test.
- A process crash between the response and the deferred task loses that token and email. The
  issue accepts this because recovery is retryable.
