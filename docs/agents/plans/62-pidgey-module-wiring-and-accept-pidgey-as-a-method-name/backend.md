# Backend Plan: Pidgey: module wiring and accept pidgey as a method name

Main plan: [plan.md](plan.md)

## Steps

- [01 — Widen the method names and export MAIL_CONFIG](backend/01-widen-method-names-and-export-mail-config.md)
- [02 — Add the Pidgey tokens and module](backend/02-add-pidgey-tokens-and-module.md)
- [03 — Import PidgeyModule in AppModule](backend/03-import-pidgey-module-in-app-module.md)
- [04 — Specs](backend/04-specs.md)
- [05 — Spec and module docs](backend/05-spec-and-module-docs.md)

## CI Checks
- `backend`: run the Jest suite and ESLint through `docker-compose` (never on the host); use the backend service's `test` and `lint` commands as defined in `docker-compose.yml` / the CircleCI `backend_tests` job.

## Notes
- The `mail/` folder must never import `pidgey/`; the only `mail/` changes are the widened name list and the `MAIL_CONFIG` export.
- `pidgey.module.ts` is the only file that constructs `PidgeyClient`.
- Keep controllers thin / logic in services: no controller is touched here.
- The token, the client and the config object must never appear in a log line or thrown message.
- Needs the read-only `security` review (see the issue's "Security review focus").
- The DI boot spec compiles only `MailModule` and `PidgeyModule` (plus whatever provides `LoggerService`, e.g. `LoggingModule`) with a faked `ConfigService`; if `LoggingModule` drags in more than it should, provide a stub `LoggerService` instead. It must never touch MySQL.
- #63 owns the env-var docs, `.env.dev.sample` and the module docs page: do not touch them.
