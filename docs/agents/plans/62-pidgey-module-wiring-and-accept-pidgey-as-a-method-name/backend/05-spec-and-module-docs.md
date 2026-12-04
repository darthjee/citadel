# Spec and module docs

1. `docs/agents/specs/pidgey/mail-changes.md`, section "Both methods always registered": add a bullet describing the caught duplicate registration — `PidgeyModule.onModuleInit` catches the `registerMethod` throw, logs one `error` line (`pidgey method registration failed`, with the reason) and boot continues, while `MailService.onApplicationBootstrap()` remains the authority on whether the configured method is registered. `registerMethod` itself still throws.
2. `docs/agents/modules/mail.md`, `Send methods` section: add a line that `MailModule` exports `MAIL_CONFIG` alongside `MailService` so a module outside `mail/` (currently `pidgey/`) can resolve the frozen config; also update the wording that says `native` is the only known method name.
3. Do not add env-var docs, `.env.dev.sample` entries or the `pidgey` module page (#63).

## Files to Change
- `docs/agents/specs/pidgey/mail-changes.md` — new bullet on the caught duplicate registration.
- `docs/agents/modules/mail.md` — `MAIL_CONFIG` export line and `native`-only wording.
