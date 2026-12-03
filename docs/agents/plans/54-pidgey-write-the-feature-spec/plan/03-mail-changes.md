# Write mail-changes.md
Create `docs/agents/specs/pidgey/mail-changes.md`, covering the additions to `backend/src/mail/` (nothing moves or is renamed):

- `MailService.registerMethod(name: MailMethodName, method: EmailMethod): void` — called by `pidgey/` in `onModuleInit`; registering a name twice throws. Fix the exact error message.
- A bootstrap check (`onApplicationBootstrap`) in `MailService` that the configured method is registered; fix its error message.
- `MAIL_METHOD_NAMES` becomes `['native', 'pidgey'] as const`; it remains the single source of truth, `native` stays first (the default).
- Both names are always registered. With email enabled, a per-call override to the method that is not configured throws `mail: <name> method is not configured`. With email disabled, any override is skipped like other sends, with no error.
- Per-method SMTP requirements in `buildMailConfig`: `CITADEL_PLACEHOLDER_EMAIL_HOST`/`_FROM`/`_PORT`/`_TIMEOUT_MS` are required/validated only when the configured method is `native`; with `pidgey` no nodemailer transporter is built. Say how `MailConfig` represents that (e.g. `transport: null`, `from: ''`) and how `NativeEmailMethod` is still registered without a transporter.
- Boot log: "outbound email enabled" carries the method (and host only for `native`).
- Current code pointers: `mail.tokens.ts`, `mail.config.ts`, `mail.module.ts` (`createMailMethods`), `mail.service.ts`.
- Required tests: extensions of `mail.config.spec.ts` (pidgey accepted without SMTP vars, native unchanged, unknown names fatal on both paths) and `mail.service.spec.ts` (`registerMethod`, duplicate rejection, bootstrap check, per-call override, disabled skip).

## Files to Change
- `docs/agents/specs/pidgey/mail-changes.md` — new.
