# Plan: Pidgey: config resolver

Issue: [60-pidgey-config-resolver.md](../../issues/60-pidgey-config-resolver.md)

## Overview
Add `buildPidgeyConfig` in `backend/src/pidgey/pidgey.config.ts`. It returns a frozen `PidgeyConfig` when email is enabled and the method is `pidgey`, and `null` otherwise. Validation is strict, and its errors reuse the `mail:` message shape through two helpers exported from `mail.config.ts`. The spec is updated to record the validation refinements.

See [backend.md](backend.md) for the full plan.
