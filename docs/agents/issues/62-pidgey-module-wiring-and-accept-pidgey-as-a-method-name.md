# Pidgey: module wiring and accept pidgey as a method name

## Problem

`backend/src/mail/` sends email through the `EmailMethod` seam, selected by `CITADEL_PLACEHOLDER_EMAIL_METHOD`. Four preparatory issues have shipped — #58 (`pidgey-client` plus the Jest transform), #59 (`MailService.registerMethod`, the bootstrap check, per-method SMTP requirements), #60 (`buildPidgeyConfig`) and #61 (`PidgeyEmailMethod`) — but nothing connects them, so the feature is currently unreachable in every boot state.

- `MAIL_METHOD_NAMES` is still `['native'] as const`, so `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey` is rejected by `collectMethodInvalid` and fails boot. With email disabled the error is `mail: the following are missing/invalid: CITADEL_PLACEHOLDER_EMAIL_METHOD`; with email enabled the unknown method falls through to the SMTP branch of `buildMailConfig` and the same error also names `CITADEL_PLACEHOLDER_EMAIL_HOST` and `CITADEL_PLACEHOLDER_EMAIL_FROM`. No release can select the method.
- `backend/src/pidgey/` holds `pidgey.config.ts` and `pidgey-email.method.ts` but no module file. The method is therefore never registered, and once the name list widens the bootstrap check in `MailService.onApplicationBootstrap()` would fail boot with `mail: configured method is not registered: pidgey`.
- `AppModule` imports `MailModule` but no pidgey module, so `onModuleInit` never runs for the provider.
- `buildPidgeyConfig` returns `null` unless email is enabled and the configured method is `pidgey`; no caller reads it outside its own specs.
- `MailModule` exports only `MailService`, so `MAIL_CONFIG` is not resolvable from any module outside `mail/`. The `export { MAIL_CONFIG, ... } from './mail.tokens.js'` at the top of `mail.module.ts` re-exports the token constant, not the provider, so importing the module does not grant access to the resolved config.

The consequence is a half-installed feature: the resolver, the `EmailMethod` implementation and the registration API exist and are unit-tested, but there is no wiring that makes `pidgey` an accepted, registrable method.

## Current behaviour (reference)

| Location | Behaviour today |
| --- | --- |
| [backend/src/mail/mail.tokens.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.tokens.ts) | `export const MAIL_METHOD_NAMES = ['native'] as const;` — `MailMethodName` is the single-member union `'native'`. |
| [backend/src/mail/mail.service.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.service.ts) | `registerMethod(name: MailMethodName, method: EmailMethod): void` throws `mail: method already registered: <name>` on a duplicate; `onApplicationBootstrap()` throws `mail: configured method is not registered: <name>`. The registry is `private readonly methods: Map<string, EmailMethod>` built from the injected `Record<string, EmailMethod>`. |
| [backend/src/mail/mail.config.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.config.ts) | `buildMailConfig` resolves and validates `CITADEL_PLACEHOLDER_EMAIL_METHOD` on both the enabled and the disabled path, defaults it to `MAIL_METHOD_NAMES[0]`, and returns early with `{ enabled: true, from: '', transport: null, method }` when the method is known and not `native`. The SMTP variables are read and validated only after that early return, so only `native` requires them. `readTrimmed` and `throwIfInvalid` are exported. |
| [backend/src/mail/mail.module.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.module.ts) | Provides `MAIL_CONFIG`, `MAIL_TRANSPORT`, `MAIL_METHODS`, `MAIL_TEMPLATES` and `MailService`; `exports: [MailService]` only. `createMailTransport` is exported and already returns `null` for an enabled config whose `transport` is `null`, logging `outbound email enabled` with `method` and no host. |
| [backend/src/pidgey/pidgey.config.ts](https://github.com/darthjee/citadel/blob/main/backend/src/pidgey/pidgey.config.ts) | `buildPidgeyConfig(configService, mailConfig)` returns `null` when email is disabled or `mailConfig.method !== 'pidgey'`, and reads no `CITADEL_PLACEHOLDER_PIDGEY_*` variable in that case. Otherwise it returns a frozen `PidgeyConfig` and throws the shared `mail:` error naming every invalid variable. |
| [backend/src/pidgey/pidgey-email.method.ts](https://github.com/darthjee/citadel/blob/main/backend/src/pidgey/pidgey-email.method.ts) | `PidgeyEmailMethod` takes a `Pick<PidgeyClient, 'send'> \| null`; `deliver` throws `mail: pidgey method is not configured` when the client is `null`, forwards only `to`/`subject`/`text`/`html`, resolves `{}`, and re-throws a redacted `mail: pidgey send failed: <code> (...)` error. |
| [backend/src/core/logger.service.ts](https://github.com/darthjee/citadel/blob/main/backend/src/core/logger.service.ts) | `debug`/`info`/`warn`/`error` all take `(message: string, attributes?: Record<string, unknown>)`. `MailModule` injects it without importing `LoggingModule`, so the logger is globally available. |
| [backend/src/app.module.ts](https://github.com/darthjee/citadel/blob/main/backend/src/app.module.ts) | `imports` lists `ConfigModule`, `EventEmitterModule`, `AuthModule`, `LoggingModule`, `MailModule`, `TodoModule`, then `TypeOrmModule.forRootAsync` and `JwtModule.registerAsync`. No pidgey module. |
| [backend/src/core/tests/app.module.spec.ts](https://github.com/darthjee/citadel/blob/main/backend/src/core/tests/app.module.spec.ts) | Never boots `AppModule`: the file comment states that booting it would establish a real MySQL connection. It asserts on `Reflect.getMetadata('providers' \| 'imports', AppModule)` instead. |

## Proposal

```ts
// backend/src/pidgey/pidgey.tokens.ts
export const PIDGEY_CONFIG = 'PIDGEY_CONFIG';
export const PIDGEY_CLIENT = 'PIDGEY_CLIENT';
export const PIDGEY_EMAIL_METHOD = 'PIDGEY_EMAIL_METHOD';

// backend/src/pidgey/pidgey.module.ts
export function buildPidgeyClientOptions(config: PidgeyConfig): PidgeyClientOptions;
export function createPidgeyClient(config: PidgeyConfig | null): Pick<PidgeyClient, 'send'> | null;

@Module({ imports: [MailModule], providers: [...] })
export class PidgeyModule implements OnModuleInit {
  onModuleInit(): void;
}
```

1. The three tokens live in `pidgey.tokens.ts`, mirroring `mail.tokens.ts`. That file exists in `mail/` precisely so `mail.service.ts` can `@Inject(...)` without importing the module, which would form a module → service → module cycle; `PidgeyModule` and any future consumer need the same arrangement.
2. `mail/` gains one line: `exports: [MailService, MAIL_CONFIG]`. Without it the `PIDGEY_CONFIG` factory cannot resolve `MAIL_CONFIG`, and boot fails with `Nest can't resolve dependencies of the PIDGEY_CONFIG factory`. This is the only change to `mail/` beyond the widening, and it keeps the dependency direction intact: `mail/` still never imports `pidgey/`.
3. `PIDGEY_CONFIG` is provided by a factory with `inject: [ConfigService, MAIL_CONFIG]` calling `buildPidgeyConfig(configService, mailConfig)`. It resolves to `null` in every boot state where email is disabled or the method is not `pidgey`.
4. `buildPidgeyClientOptions(config)` is pure and returns exactly `{ token, baseUrl, timeoutMs, maxRetries }`. It never sets `allowInsecureHttp` and never sets `retryAmbiguous`.
5. `createPidgeyClient(config)` returns `null` when `config` is `null`, and otherwise `new PidgeyClient(buildPidgeyClientOptions(config))`.
6. `PIDGEY_CLIENT` is provided with `inject: [PIDGEY_CONFIG]` and `useFactory: createPidgeyClient`. One client per process: every `send` shares it.
7. `PIDGEY_EMAIL_METHOD` is provided with `inject: [PIDGEY_CLIENT]` and `useFactory: (client) => new PidgeyEmailMethod(client)`, so the method is constructed with the possibly-`null` client and is always constructible.
8. `PidgeyModule` imports `MailModule` and nothing else, and exports nothing: `AppModule` is its only importer.
9. `onModuleInit` calls `mailService.registerMethod('pidgey', method)` in every boot state that reaches initialization — enabled, and disabled — because the bootstrap check runs in every state too.
10. `MAIL_METHOD_NAMES` becomes `['native', 'pidgey'] as const`, `native` first so it stays the default. `MailMethodName` widens with it, which is what makes the `'pidgey'` literal in `registerMethod` type-check.
11. `PidgeyModule` is added to `AppModule`'s `imports` immediately after `MailModule`, so the dependency reads in order.

### States that never reach `onModuleInit`

A boot that fails inside a provider factory never reaches any `onModuleInit`. With email enabled and an invalid `CITADEL_PLACEHOLDER_EMAIL_METHOD`, `buildMailConfig` throws inside the `MAIL_CONFIG` factory and Nest aborts boot. The same applies to a missing or invalid `CITADEL_PLACEHOLDER_PIDGEY_*` variable, which throws inside the `buildPidgeyConfig` call. Registration is therefore exercised only in the boot states that complete provider construction, and the misconfigured states are asserted by the config specs and by `app.module.spec.ts`, not by the registration spec.

### Registration failure handling

`registerMethod` throws on a duplicate name. `PidgeyModule.onModuleInit` wraps the call in a `try`/`catch` and, on failure, emits a single `logger.error('pidgey method registration failed', { context: 'PidgeyModule', reason })` line, where `reason` is the caught error's message. Boot does not fail from this path. `MailService.onApplicationBootstrap()` remains the authority on whether the configured method ended up registered: with email enabled and `pidgey` configured, an unregistered method still fails boot there, with `mail: configured method is not registered: pidgey`.

### Boot-state matrix

| Enabled | Method | SMTP variables | `PIDGEY_*` variables | `PidgeyConfig` | `PIDGEY_CLIENT` | Reaches `onModuleInit` | Registered |
| --- | --- | --- | --- | --- | --- | --- | --- |
| no | `native` (default) | not read | not read | `null` | `null` | yes | yes |
| no | `pidgey` | not read | not read | `null` | `null` | yes | yes |
| yes | `native` | required | not read | `null` | `null` | yes | yes |
| yes | `pidgey` | not read | required | frozen object | built | yes | yes |
| yes/no | unknown | — | — | `buildMailConfig` throws in the factory | — | no | — |

## Expected

- `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey` with email enabled and a valid `PIDGEY_BASE_URL`/`PIDGEY_TOKEN` boots, builds exactly one `PidgeyClient`, registers the method, and passes the bootstrap check.
- With email disabled, `pidgey` is an accepted name, the module boots, the method is registered, and no `PIDGEY_*` variable is read.
- Selecting `native` leaves `buildPidgeyConfig` short-circuiting to `null` without reading any `PIDGEY_*` variable; `native` keeps its previous SMTP requirements.
- An unknown method name still fails boot naming `CITADEL_PLACEHOLDER_EMAIL_METHOD`, on both the enabled and the disabled path; on the enabled path the same error also names `CITADEL_PLACEHOLDER_EMAIL_HOST` and `CITADEL_PLACEHOLDER_EMAIL_FROM`, because the unknown value falls through to the SMTP branch.
- `MAIL_CONFIG` is resolvable from a module that imports `MailModule`, and `MailService` remains exported as before.
- The client is built without `allowInsecureHttp` and without `retryAmbiguous`.
- Neither the client, the token, nor the config object appears in any log line or thrown message.
- A per-call `method: 'pidgey'` override reaches the client when it exists, and throws `mail: pidgey method is not configured` when it does not.
- A duplicate registration attempt produces one `error` log line and does not abort boot.
- Backward compatible: a deployment with `CITADEL_PLACEHOLDER_EMAIL_METHOD` unset or `native` behaves exactly as before — same default, same SMTP requirements, no `PIDGEY_*` variable read, no new required variable. The `MAIL_CONFIG` export is additive, and `PidgeyModule` registers a method that is never selected unless asked for.

## Design decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| `MAIL_CONFIG` visibility | Widen `mail/`'s exports to `[MailService, MAIL_CONFIG]` | The provider must be reachable from a module outside `mail/`. Exporting it keeps `mail/` unaware of `pidgey/`; the alternatives — a second `buildMailConfig` call in `pidgey/` (double env validation, rejected by the spec) or a new port — add more surface for a one-line need. |
| Token placement | New `pidgey.tokens.ts`, mirroring `mail.tokens.ts` | Follows the existing reason for that file: services inject tokens without importing the module, avoiding a module → service → module cycle. |
| Client construction site | `PIDGEY_CLIENT` provider in `pidgey.module.ts`, with `createPidgeyClient(config)` exported for specs | Keeps the one-client-per-process rule in one place and gives specs a seam that does not need a live HTTP server. |
| Option building | Separate pure `buildPidgeyClientOptions(config)` | Makes "never sets `allowInsecureHttp` / `retryAmbiguous`" directly assertable without spying on a constructor inside an ESM-only package, which is fragile under Jest. |
| Module exports | `PidgeyModule` exports nothing | `AppModule` is its only importer; the method is consumed through the `MailService` registry, not through DI. An unused export would be dead surface. |
| Module import order | Directly after `MailModule` in `AppModule.imports` | `PidgeyModule` imports `MailModule`; adjacent placement makes the dependency legible as the file is read. |
| Duplicate registration | `registerMethod` throws; `onModuleInit` catches and logs `error` | A duplicate means a second module registered the same name. The registry stays single-source and `mail-changes.md`'s contract for `registerMethod` is unchanged; the failure is owned by the wiring, while the bootstrap check still provides the authoritative guard for the configured method. |
| Method name typing | `registerMethod(name: MailMethodName, …)`; `MailConfig.method` stays `string` | The union belongs at the registration boundary the spec names. `MailConfig.method` is already validated against the same list in `buildMailConfig`, so narrowing it would force a cast in `pidgey.config.ts` without adding safety. |
| Registration site | `PidgeyModule.onModuleInit` calls `MailService.registerMethod`; `mail/` never imports `pidgey/` | This is the extension point the epic (#53) chose. Rejected: `MailModule` importing `PidgeyModule` (module → module cycle and `mail/` coupled to a provider), and a multi-provider DI token collecting methods (a second registry beside `registerMethod`, which #59 already shipped). |
| Client lifecycle | No `onModuleDestroy`; one `PidgeyClient` per process | `pidgey-client` documents no `close`/`destroy` and holds no persistent connection, so there is nothing to release. |
| Boot-state verification | No `AppModule` boot: `Reflect.getMetadata` for the wiring, plus `buildMailConfig`/`buildPidgeyConfig` called directly with a fake `ConfigService` | Matches the existing `app.module.spec.ts`, which deliberately avoids a real MySQL connection, and tests the matrix without a database. The DI wiring itself is additionally covered by a `Test.createTestingModule` boot spec of `MailModule` + `PidgeyModule` only (see Testing), which also needs no database. |

### Edge cases (pinned)

- Email disabled with `pidgey` selected: both `PidgeyConfig` and `PIDGEY_CLIENT` are `null`; `PidgeyEmailMethod` is still constructed with the `null` client and still registered.
- Email enabled with `pidgey` selected and `PIDGEY_BASE_URL` missing: boot fails inside `buildPidgeyConfig` with `mail: CITADEL_PLACEHOLDER_EMAILS_ENABLED is true but the following are missing/invalid: CITADEL_PLACEHOLDER_PIDGEY_BASE_URL`. The provider factory throws before any `onModuleInit`.
- Email enabled with an unknown method: boot fails inside the `MAIL_CONFIG` factory, naming `CITADEL_PLACEHOLDER_EMAIL_HOST`, `CITADEL_PLACEHOLDER_EMAIL_FROM` and `CITADEL_PLACEHOLDER_EMAIL_METHOD`.
- Per-call override to `pidgey` while `native` is configured: the method exists in the registry, so the call is dispatched and `PidgeyEmailMethod.deliver` throws `mail: pidgey method is not configured`.
- `PidgeyModule` imported more than once (directly or transitively): Nest modules are singletons, so `onModuleInit` runs once and `registerMethod` is called once; the duplicate-registration path is reachable only if a *different* module registers the name `pidgey`.
- Hook ordering: Nest runs every module's `onModuleInit` before any `onApplicationBootstrap`, so `PidgeyModule` has registered the method before `MailService`'s bootstrap check runs, regardless of import order.
- Per-call override to `pidgey` with email disabled: skipped like any other send, resolving `{ status: 'skipped', method: 'pidgey' }`, with no error.

## Implementation notes

- `pidgey.module.ts` is the only file that constructs `PidgeyClient`; `pidgey-email.method.ts` keeps importing only the `PidgeyClient` and `PidgeyError` types and values it needs.
- `createPidgeyClient` receives either the frozen object from `buildPidgeyConfig` or `null`; it never builds options from unvalidated input.
- The `MAIL_TRANSPORT` provider is untouched: under `pidgey` it already resolves to `null` because `mail-changes.md`'s per-method SMTP requirement shipped in #59.
- Widening `MAIL_METHOD_NAMES` changes `MailMethodName` for every consumer. `mail/tests/mail.service.spec.ts` registers a fake name with a cast in three call sites across two `it` blocks (`registerMethod('fake' as never, …)`), and those stay valid; no other consumer narrows on the union.
- `backend/src/pidgey/tests/` gains a module spec; the three existing specs (`pidgey-client.spec.ts`, `pidgey.config.spec.ts`, `pidgey-email.method.spec.ts`) are unchanged by the widening.
- The spec does not need amending for the duplicate-registration decision: `mail-changes.md` requires `registerMethod` to throw, and it still does. What the spec lacks is a description of the `onModuleInit` catch, so this PR adds a new bullet to `mail-changes.md`'s "Both methods always registered" section covering the caught duplicate and the boot continuing.
- `docs/agents/modules/mail.md` gains a line about the `MAIL_CONFIG` export in its `Send methods` section; the `pidgey` module docs page stays out of scope (#63).

## Security review focus

For the read-only `security` reviewer: the token and `PidgeyConfig` never reach a log line or error message (the duplicate-registration `reason` is only `mail: method already registered: pidgey`); the client is built from the validated frozen config only, never with `allowInsecureHttp` or `retryAmbiguous`; no new endpoint or env read is added in `core`/`auth`.

## Testing

`backend/src/pidgey/tests/pidgey.module.spec.ts` (new):
- `createPidgeyClient(null)` returns `null`; a valid `PidgeyConfig` returns a client whose `send` is a function.
- `buildPidgeyClientOptions` returns exactly `{ token, baseUrl, timeoutMs, maxRetries }` and the object has no `allowInsecureHttp` and no `retryAmbiguous` key.
- `onModuleInit` registers under `'pidgey'`, so a `MailService` built from the same registry can dispatch to it.
- With email disabled, `onModuleInit` still registers and the injected method holds a `null` client, so `deliver` throws `mail: pidgey method is not configured`.
- A duplicate registration makes `onModuleInit` log one `error` line and not throw.
- The log line carries the reason but never the token or the config object.

- DI boot (`Test.createTestingModule` importing `MailModule` and `PidgeyModule` only, with `ConfigService` overridden by a fake): the module compiles and boots for disabled/native, disabled/pidgey, enabled/native and enabled/pidgey (the last with valid `PIDGEY_*` values), `MailService` ends up with `pidgey` registered, and exactly one `PIDGEY_CLIENT` exists in the enabled/pidgey case. A missing `PIDGEY_BASE_URL` or an unknown method makes `compile()` reject with the pinned error. This is the only test that catches `Nest can't resolve dependencies of the PIDGEY_CONFIG factory`.

`backend/src/mail/tests/mail.config.spec.ts` (extended):
- `pidgey` is accepted with email enabled and no SMTP variables set.
- `native` still requires the SMTP variables.
- An unknown name fails on both the enabled and the disabled path, and on the enabled path the error names `HOST`, `FROM` and `METHOD`.

`backend/src/mail/tests/mail.module.spec.ts` (extended):
- `MailModule`'s `exports` contains `MailService` and `MAIL_CONFIG`, so the `PIDGEY_CONFIG` factory can resolve the provider.

`backend/src/pidgey/tests/pidgey.config.spec.ts` (extended):
- with `MAIL_METHOD_NAMES` widened, the enabled + `pidgey` path still requires only `PIDGEY_BASE_URL` and `PIDGEY_TOKEN`.

`backend/src/core/tests/app.module.spec.ts` (extended):
- `Reflect.getMetadata('imports', AppModule)` contains `PidgeyModule`, at the index right after `MailModule`.
- the boot-state matrix (disabled/native, disabled/pidgey, enabled/native, enabled/pidgey, enabled with the method's own variables missing, unknown name) is exercised through `buildMailConfig` and `buildPidgeyConfig` with a fake `ConfigService`, without booting `AppModule`.

## Context

Spawned from the Pidgey epic, #53, and part of it. Depends on #58 (`pidgey-client` and the Jest transform), #59 (mail method registration and per-method SMTP requirements), #60 (config resolver) and #61 (`EmailMethod` and failure mapping) — all shipped. Owner: `backend`. Needs the read-only `security` review.

- Feature spec: [docs/agents/specs/pidgey/README.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/README.md)
- Mail changes: [docs/agents/specs/pidgey/mail-changes.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/mail-changes.md)
- Pidgey module: [docs/agents/specs/pidgey/pidgey-module.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/pidgey-module.md)
- Security: [docs/agents/specs/pidgey/security.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/security.md)
- Mail module docs: [docs/agents/modules/mail.md](https://github.com/darthjee/citadel/blob/main/docs/agents/modules/mail.md)
- Client guide: [docs/agents/external/pidgey-nodejs/README.md](https://github.com/darthjee/citadel/blob/main/docs/agents/external/pidgey-nodejs/README.md)
- Epic: https://github.com/darthjee/citadel/issues/53
- This issue: https://github.com/darthjee/citadel/issues/62

## Out of Scope

Environment variable docs, `.env.dev.sample` and the module docs page — all three are owned by #63. Caller-supplied idempotency keys, provider fallback, a Pidgey health check, a `from` override, multiple recipients and template changes.
