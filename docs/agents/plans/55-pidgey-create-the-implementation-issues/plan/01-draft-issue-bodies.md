# Draft the six issue bodies

Write one body file per issue in the scratchpad (never committed), following the issue's "Breakdown (decided)" table:

- **A** — `pidgey-client@0.1.0` exact pin via docker-compose, and the Jest `.js` transform plus `transformIgnorePatterns` exception. Spec: `tooling.md`. Blocked by: none.
- **B** — `MailService.registerMethod`, bootstrap check, per-method SMTP requirements (`transport: null`), the `mail: <name> method is not configured` error, boot log. `MAIL_METHOD_NAMES` NOT widened. Spec: `mail-changes.md`. Blocked by: none.
- **C1** — `pidgey/` `buildPidgeyConfig` and `pidgey.config.spec.ts`. Spec: `pidgey-module.md`, `security.md`. Blocked by: A.
- **C2** — `PidgeyEmailMethod` and the redacted failure mapping, `pidgey-email.method.spec.ts` with a fake client. Spec: `pidgey-module.md`, `security.md`. Blocked by: A.
- **C3** — `PidgeyModule` (`onModuleInit` registers `pidgey`), `AppModule` import, widen `MAIL_METHOD_NAMES` to `['native','pidgey']`, boot-state matrix in `app.module.spec.ts`. Spec: `README.md`, `mail-changes.md`. Blocked by: B, C1, C2.
- **E** — `docs/agents/environment-variables.md`, `.env.dev.sample`, a `pidgey` module page. Spec: `pidgey-module.md`. Blocked by: C3.

Each body: Description, Expected Behavior, spec link (GitHub URL under `docs/agents/specs/pidgey/`), the spec file's "Required tests", Blocked by (filled in step 02), Owner `backend`, and the spec-sync line.

## Files to Change
- None committed; body files live in the scratchpad.
