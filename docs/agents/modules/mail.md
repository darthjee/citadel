# Module — Mail

Citadel Placeholder's general-purpose transactional-email sender. **Always-on** — imported directly into
`AppModule` (see `docs/agents/architecture/modular-pattern.md`'s classification), not
lazy-loaded. It has **no HTTP surface** (no controller, routes, DTOs, entities, or migrations);
other modules and event listeners consume it through the exported `MailService`, injected via
direct DI. First consumer: the password-recovery email, an
`@OnEvent('password-recovery.requested')` listener in the **Auth** module
(`backend/src/auth/events/password-recovery-requested.listener.ts`) that calls
`MailService.sendEmailTemplate` with the `password-recovery` template.

## Configuration

All configuration comes from the `CITADEL_PLACEHOLDER_EMAIL_*` env vars (see
[`environment-variables.md`](../environment-variables.md)), read **once at boot** by
`mail.config.ts`'s `buildMailConfig` — no class reads `process.env`. `mail.module.ts` is the only
file that imports `nodemailer`; it turns the resolved config into a `nodemailer.Transporter`
(or `null`) and, from that, builds the `EmailMethod` registry (see **Send methods** below)
injected into `MailService` alongside the frozen `MailConfig`.

Three boot states:

- **Disabled** — `CITADEL_PLACEHOLDER_EMAILS_ENABLED` is anything other than `'true'` (the default). No
  transporter is created; `MailService.sendEmail` logs and skips. `CITADEL_PLACEHOLDER_EMAIL_METHOD` is still
  resolved and validated on this path (see **Send methods**).
- **Enabled** — `CITADEL_PLACEHOLDER_EMAILS_ENABLED='true'`. The SMTP variables
  (`CITADEL_PLACEHOLDER_EMAIL_HOST` and `_FROM`, required; `_PORT` and `_TIMEOUT_MS`, optional) are
  read and validated **only when the configured method is `native`**; for any other known method the config is
  `{ enabled: true, from: '', transport: null, method }` and no transporter is built. For `native`,
  a valid `CITADEL_PLACEHOLDER_EMAIL_HOST` and `CITADEL_PLACEHOLDER_EMAIL_FROM` are required and
  the transporter is built: `465` ⇒ implicit TLS (`secure`), other ports ⇒
  STARTTLS forced when `CITADEL_PLACEHOLDER_EMAIL_USE_TLS` (default `true`); `auth` is sent only when both
  `CITADEL_PLACEHOLDER_EMAIL_USER` and `CITADEL_PLACEHOLDER_EMAIL_PASSWORD` are set; connection/greeting/socket timeouts
  are bounded by `CITADEL_PLACEHOLDER_EMAIL_TIMEOUT_MS` (default `10000`). When SMTP credentials are
  configured, `CITADEL_PLACEHOLDER_EMAIL_USE_TLS=false` is ignored on non-465 ports — STARTTLS stays
  required so the credentials are never offered over a plaintext fallback.
- **Enabled but misconfigured** — enabled with `native` and a missing/invalid required var, or an
  unknown `CITADEL_PLACEHOLDER_EMAIL_METHOD`. `buildMailConfig` throws at boot, naming every offending var.

## API

`MailService.sendEmail(params: SendEmailParams): Promise<SendEmailResult>`

- `SendEmailParams` — `{ to, subject, body, html?, from?, method? }`. `from` defaults to
  `CITADEL_PLACEHOLDER_EMAIL_FROM`; `method` defaults to `CITADEL_PLACEHOLDER_EMAIL_METHOD` (see **Send methods**).
- `SendEmailResult` — `{ status: 'sent', method, messageId }` or `{ status: 'skipped', method }`.
  `method` always names whichever `EmailMethod` was resolved, on both outcomes.
- When email is **disabled**, `sendEmail` never throws for that reason — it returns
  `{ status: 'skipped', method }` without touching a method/transport. An unknown `method` still
  throws even when disabled (see **Send methods**).
- When email is **enabled**, a send that the resolved method rejects (or that throws) **rejects**
  the promise. Best-effort swallowing is the caller's decision, not the module's.
- Guards: an empty `to` rejects with `mail: 'to' is required`; a `\r`/`\n` in `to`, `subject`, or
  the effective `from` rejects with `mail: header field contains a newline` (header-injection
  protection).

`MailService.sendEmailTemplate(params: SendEmailTemplateParams): Promise<SendEmailResult>`

- `SendEmailTemplateParams` — `{ to, template, variables, from?, method? }`. `from` / `method`
  behave exactly as in `SendEmailParams`; `template` names a directory under
  `backend/src/mail/templates/` and `variables` are interpolated into its `{{placeholder}}`
  slots (see **Templates** below).
- Shares `sendEmail`'s send path: same method resolution, the same header guards (applied to the
  **rendered** subject), the same failure logging, and the same `SendEmailResult`.
- When email is **disabled** it returns `{ status: 'skipped', method }` **without rendering the
  template** — so an unknown template or a missing variable only rejects when mail is
  **enabled**. An unknown `method` still throws disabled or not.

## Send methods

Delivery is abstracted behind the `EmailMethod` interface (`mail.method.ts`): one async
`deliver({ from, to, subject, text, html })` resolving to `{ messageId? }` or rejecting.
`mail.module.ts` builds a registry — a plain object keyed by method name — from the boot-time
transporter, and injects it into `MailService` as `MAIL_METHODS`.

- **`native`** (`NativeEmailMethod`) — always registered. One of the two known method names (`native`, `pidgey`).
  Delivers through the injected nodemailer `Transporter`; a `sendMail` result with an empty
  `accepted` and a non-empty `rejected` throws `mail: recipient rejected: <masked addrs>`: the rejected
  recipients appear in masked form only (`u***@example.com`, via `mail/mask-address.ts`), so `reason`
  never carries a raw address on any shipped method. It holds a
  `null` transporter when email is disabled or the configured method is not `native`; `deliver`
  then throws `mail: native method is not configured` without touching the transporter.
- **`pidgey`** — registered by the `pidgey` module (outside `mail/`) and selected with
  `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`. It delivers through the Pidgey HTTP service instead of
  SMTP; see [`pidgey.md`](pidgey.md).
- **`CITADEL_PLACEHOLDER_EMAIL_METHOD`** selects the default method (`native` when unset/blank); `mail.config.ts`
  validates it against the same known-method-names list the registry is built from
  (`MAIL_METHOD_NAMES` in `mail.tokens.ts`), so the two can't drift. An unknown configured value
  throws at boot, alongside any other missing/invalid var.
- `SendEmailParams.method` overrides the configured default for one call. `MailService.sendEmail`
  resolves `method = params.method ?? config.method` and validates it against the registry
  **before** the disabled short-circuit and before any transport work — an unknown method always
  throws `mail: unknown method: <name>`, disabled or not.
- **`registerMethod(name: MailMethodName, method: EmailMethod)`** adds a method to the registry.
  It is meant to be called from another module's `onModuleInit` (`mail/` never imports that
  module). Registering a name that is already registered throws
  `mail: method already registered: <name>`. The registry is not locked after bootstrap.
- **Bootstrap check** — `MailService.onApplicationBootstrap()` throws
  `mail: configured method is not registered: <name>` when the configured method is not in the
  registry. It runs in every boot state, enabled or disabled.
- **"Not configured"** is owned by each method, not by `MailService`: a method that is registered
  but has no configuration throws `mail: <name> method is not configured` from its own `deliver`
  (for `native`, a `null` transporter). With email enabled, a per-call override to such a method
  goes through the normal failure path (logged as `mail send failed`, then rethrown); with email
  disabled the send is skipped (`{ status: 'skipped', method }`) with no error. The order of
  checks is unchanged: unknown method, disabled short-circuit, header guards, `deliver`.
- `MAIL_METHOD_NAMES` is `['native', 'pidgey']` (`native` first, so it stays the default); any other
  `CITADEL_PLACEHOLDER_EMAIL_METHOD` value is rejected at boot. `pidgey` is registered by
  `PidgeyModule` (outside `mail/`) through `registerMethod`.
- `MailModule` exports `MAIL_CONFIG` alongside `MailService`, so a module outside `mail/` (currently
  `pidgey/`) can resolve the frozen config. `MAIL_CONFIG` holds the SMTP credentials
  (`transport.auth.user` / `transport.auth.pass`): it must never be logged or serialised.

## Templates

- **Location** — `backend/src/mail/templates/<name>/`: `subject.txt` (required), `body.txt`
  (required), `body.html` (optional).
- **Discovery** — a boot-time directory scan (`template-registry.ts`'s `buildTemplateRegistry`)
  reads each `<name>/` into a frozen raw (pre-interpolation) record, provided as `MAIL_TEMPLATES`
  from `mail.module.ts`. The module resolves the templates directory relative to its own compiled
  location (`import.meta.url`), and `nest-cli.json`'s `compilerOptions.assets` copies
  `mail/templates/**` into `dist/` so the scan works under `node dist/main.js` too.
- **Boot behaviour** — a template directory missing `subject.txt` or `body.txt` **fails boot**,
  naming the missing file. An empty or absent `templates/` directory is **not** an error (empty
  registry). `password-recovery` is the first shipped template (see **Shipped templates**
  below). The subject's single trailing newline is stripped so it never trips the
  header-injection guard.
- **Shipped templates**
  - `password-recovery` — subject `Reset your Citadel Placeholder password`; the only variable is
    `{{resetUrl}}` (on its own line so mail clients linkify it); no `body.html`. Consumed by
    `auth/events/password-recovery-requested.listener.ts` (best-effort, on
    `password-recovery.requested`) and `Auth`'s `AdminService.sendRecoveryEmail` (synchronous),
    both via `sendEmailTemplate`.
- **Rendering** — `renderTemplate(registry, name, variables)` (pure, `render-template.ts`) →
  `{ subject, text, html? }`. `{{variable}}` placeholders (whitespace inside the braces
  tolerated) are interpolated; a placeholder with no matching key **throws**, naming the template
  and key; extra keys are ignored. Substituted values are HTML-escaped (`& < > " '`) in
  `body.html` **only**, and inserted verbatim in `subject.txt` / `body.txt`. `html` is present in
  the result only when the template defines a `body.html`. The template owns the subject.

## Logging

- Boot: one `info` line stating `enabled` or `disabled`. "Enabled" is decided by `config.enabled`
  alone and carries the `method`, plus the SMTP `host` only for `native` (the only case that builds
  a transporter). Never the whole config object, which holds the SMTP password.
- Per call, when enabled: one `debug` line (`email enabled; sending`) before the send guards run,
  with the masked recipient, the resolved `method` and, for `sendEmailTemplate` only, the
  `template` name.
- Per call, when disabled: one `debug` line (`email disabled; skipping send`) with the masked
  recipient, resolved `method`, and, for `sendEmailTemplate` only, the `template` name (it skips
  before rendering).
- On send failure: one `error` line (`mail send failed`) with the masked recipient, resolved
  `method`, `reason`, and, for `sendEmailTemplate` only, the `template` name.
- The recipient is always logged masked, one entry per recipient of a comma-separated list, in order:
  `u***@example.com` (first character of the local part, `***`, the domain verbatim). A display name
  is dropped, and a malformed or blank value becomes `***`. The helper is `mail/mask-address.ts`
  (`maskAddress` / `maskRecipients`); new log sites in `mail/` must reuse it.
- The subject is never logged: a template send logs `template: '<name>'` instead, and a direct
  `sendEmail` logs neither.
- Message `body`/`html` and credentials are never logged.

## Testing

- `tests/mail/mail.config.spec.ts` — unit specs for `buildMailConfig`: disabled/enabled
  resolution, required-var validation (including `CITADEL_PLACEHOLDER_EMAIL_METHOD`; `native` still
  requires the SMTP variables, and an unknown method is fatal on both the enabled and disabled
  paths), and the port/TLS/auth/timeout mapping, with a fake `ConfigService`.
- `tests/mail/mail.method.spec.ts` — unit specs for `NativeEmailMethod.deliver`: the `sendMail`
  call shape, the resolved `messageId`, the masked recipient-rejection throw, and the `null`-transporter
  case (`mail: native method is not configured`, `sendMail` untouched).
- `tests/mail/mail.module.spec.ts` — unit specs for the exported `createMailTransport` with a fake
  logger, covering the three boot states (disabled; enabled `native` logging `method` and `host`
  and returning a transporter; enabled with another method via a cast fake config logging `method`
  with no `host` and returning `null`), and that neither the config object nor the SMTP password
  is ever logged.
- `tests/mail/mask-address.spec.ts` — unit specs for `maskAddress` / `maskRecipients`: the mask
  format, display names, malformed input, multiple recipients and the pinned edge cases.
- `tests/mail/mail.service.*.spec.ts` — unit specs that `new MailService(config, fakeMethods,
  fakeTemplates, logger)`: successful `sendEmail` (default and per-call `method`), `from`
  fallback/override, the disabled skip path, delivery-failure logging (asserting the bodies, the raw
  recipient and the subject are not leaked, and the masked `to` / `template` correlation), recipient rejection, the `to`/header-injection guards, and the unknown-method
  throw (both enabled and disabled), `registerMethod` (a registered method is usable; a duplicate
  throws), the bootstrap check (throws for an unregistered configured method, passes otherwise),
  and a per-call override to the unconfigured method (throws `not configured` when enabled, skipped
  when disabled). Also the `sendEmailTemplate` cases: render + delegate,
  `from`/`method` passthrough, disabled-skips-before-rendering, unknown template, missing
  variable, unknown method, the header-injection guard on the rendered subject, and non-leaking
  failure logs.
- `tests/mail/render-template.spec.ts` — unit specs for `renderTemplate` against a synthetic
  in-memory registry: verbatim vs. HTML-escaped substitution, spaced placeholders, missing
  variable / unknown template throws, ignored extra keys, and the absent-`html` branch.
- `tests/mail/password-recovery.template.spec.ts` — unit specs that render the real on-disk
  `password-recovery` template (via `buildTemplateRegistry` + `renderTemplate`) from
  `{ resetUrl }`: registry key present, static subject, the URL on its own line, the two
  reassurance sentences present, no `html`, and the missing-`resetUrl` throw.
- `tests/mail/template-registry.spec.ts` — unit specs for `buildTemplateRegistry` over a
  `tests/support/mail/fixtures/` template tree: keying, trailing-newline strip, verbatim bodies, the
  optional-`html` branch, frozen output, the missing-`body.txt` throw, and the
  empty/absent-directory branches.
