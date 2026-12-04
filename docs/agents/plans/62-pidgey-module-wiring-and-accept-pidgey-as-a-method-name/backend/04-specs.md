# Specs

Follow the existing spec style in each folder (see the three existing `pidgey/tests/` specs and `mail/tests/`).

**`backend/src/pidgey/tests/pidgey.module.spec.ts` (new):**
- `createPidgeyClient(null)` is `null`; a valid `PidgeyConfig` yields a client whose `send` is a function.
- `buildPidgeyClientOptions` returns exactly `{ token, baseUrl, timeoutMs, maxRetries }`, with no `allowInsecureHttp` and no `retryAmbiguous` key.
- `onModuleInit` registers under `'pidgey'`, so a `MailService` built from the same registry can dispatch to it.
- With email disabled, `onModuleInit` still registers and the method holds a `null` client, so `deliver` throws `mail: pidgey method is not configured`.
- A duplicate registration makes `onModuleInit` log exactly one `error` line and not throw; the line carries the reason but never the token or the config object.
- DI boot (`Test.createTestingModule` importing `MailModule` and `PidgeyModule` only, `ConfigService` overridden with a fake): compiles and boots for disabled/native, disabled/pidgey, enabled/native and enabled/pidgey (valid `PIDGEY_*`); `MailService` ends up with `pidgey` registered; exactly one `PIDGEY_CLIENT` in enabled/pidgey. A missing `PIDGEY_BASE_URL` or an unknown method makes `compile()` reject with the pinned error.

**`backend/src/mail/tests/mail.config.spec.ts` (extend):** `pidgey` accepted with email enabled and no SMTP variables; `native` still requires them; an unknown name fails on both the enabled and disabled paths, and on the enabled path the error names `HOST`, `FROM` and `METHOD`.

**`backend/src/mail/tests/mail.module.spec.ts` (extend):** the module's `exports` contains `MailService` and `MAIL_CONFIG`.

**`backend/src/pidgey/tests/pidgey.config.spec.ts` (extend):** with the list widened, enabled + `pidgey` still requires only `PIDGEY_BASE_URL` and `PIDGEY_TOKEN`.

**`backend/src/core/tests/app.module.spec.ts` (extend):** `Reflect.getMetadata('imports', AppModule)` contains `PidgeyModule` at the index right after `MailModule`; the boot-state matrix (disabled/native, disabled/pidgey, enabled/native, enabled/pidgey, enabled with the method's own variables missing, unknown name) is exercised via `buildMailConfig` and `buildPidgeyConfig` with a fake `ConfigService`, without booting `AppModule`.

Existing specs registering a fake name with `'fake' as never` in `mail.service.spec.ts` stay valid.

## Files to Change
- `backend/src/pidgey/tests/pidgey.module.spec.ts` — new.
- `backend/src/mail/tests/mail.config.spec.ts` — extend.
- `backend/src/mail/tests/mail.module.spec.ts` — extend.
- `backend/src/pidgey/tests/pidgey.config.spec.ts` — extend.
- `backend/src/core/tests/app.module.spec.ts` — extend.
