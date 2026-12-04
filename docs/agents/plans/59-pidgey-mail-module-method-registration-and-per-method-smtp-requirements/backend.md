# Backend Plan: Pidgey: mail module method registration and per-method SMTP requirements

Main plan: [plan.md](plan.md)

## Overview
Add method registration, a bootstrap check and per-method SMTP requirements to `backend/src/mail/`, without widening `MAIL_METHOD_NAMES` (it stays `['native']`) and without touching `pidgey/`. `native` behaves exactly as before. The only observable change on `native` is the new `method` field on the "outbound email enabled" boot log line.

## Context
- Spec: `docs/agents/specs/pidgey/mail-changes.md` (every section except "Method names").
- `MailService` (`mail.service.ts`) holds a `Map<string, EmailMethod>` built from the `MAIL_METHODS` provider and resolves methods per call. Check order: unknown method, then disabled short-circuit, then header guards, then `deliver`. That order stays unchanged.
- `buildMailConfig` (`mail.config.ts`) validates the method on both paths and, when enabled, always requires the SMTP variables.
- `createMailTransport` (`mail.module.ts`, private) logs "outbound email disabled" whenever `transport` is `null`. That must change to key off `config.enabled` only.
- `NativeEmailMethod` (`mail.method.ts`) assumes a non-null transporter.

## Steps

- [01 — Per-method SMTP requirements in buildMailConfig](backend/01-per-method-smtp-requirements.md)
- [02 — NativeEmailMethod tolerates a null transporter](backend/02-native-null-transporter.md)
- [03 — Boot log and createMailTransport export](backend/03-boot-log-and-transport.md)
- [04 — registerMethod and the bootstrap check in MailService](backend/04-register-method-and-bootstrap-check.md)
- [05 — Documentation](backend/05-documentation.md)

## CI Checks
- `backend`: `docker-compose run citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes
- Never run `yarn`/`node` on the host. Always go through `docker-compose`.
- The enabled, non-`native` branch of `buildMailConfig` cannot be reached through env vars while `MAIL_METHOD_NAMES` is `['native']`. The issue defers its config-spec case to the wiring issue. If coverage thresholds complain, cover it by mocking `mail.tokens.js` (`jest.unstable_mockModule`, since the backend is ESM) rather than widening the list.
- The bootstrap check cannot fire with a real config in this issue. Only the spec exercises it, through a fake config cast to `MailConfig`.
- If any decision here contradicts `docs/agents/specs/pidgey/`, update the spec in the same PR.
