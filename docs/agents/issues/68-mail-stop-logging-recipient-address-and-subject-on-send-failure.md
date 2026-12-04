# Issue: Mail: stop logging recipient address and subject on send failure

## Description

- Spawned from #61 (Pidgey: email method and redacted failure mapping), whose redaction covers only the thrown `reason`, not the sibling fields. The issue comment records the link: "Spawned from #61".
- Epic: #53. Sibling work: #59 (method registration and the bootstrap check), #60 (config resolver), #62 (module wiring and the widened `MAIL_METHOD_NAMES`). All four are merged.
- Module affected: `backend/src/mail/` — the always-on transactional-email sender with no HTTP surface.
- Reference docs: [`docs/agents/modules/mail.md`](https://github.com/darthjee/citadel/blob/main/docs/agents/modules/mail.md) (Logging, Send methods), [`docs/agents/specs/pidgey/security.md`](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/security.md) (Redaction), [`docs/agents/architecture/backend.md`](https://github.com/darthjee/citadel/blob/main/docs/agents/architecture/backend.md) (Testing, Error responses).
- Labels on the issue: Documentation, Feature, shipit, Spawned. Status: Backlog.

## Problem

`MailService.#send` (`backend/src/mail/mail.service.ts`) writes the full recipient address and the message subject to the logs on both turns of the send path: the `debug` line emitted before delivery, and the `error` line emitted when delivery rejects. The recipient address is personal data, and the subject can carry user-specific content — the shipped `password-recovery` template has a static subject, but `sendEmail` accepts an arbitrary caller-supplied subject, so the module cannot assume it is harmless.

The leak is independent of the provider. It happens with `native` (nodemailer over SMTP) and with `pidgey`, because the logging site lives in `MailService`, not in an `EmailMethod` implementation. As of `main` at `dd8eb10`, both methods are wired: `MAIL_METHOD_NAMES` is `['native', 'pidgey']` and `PidgeyModule` registers `pidgey` from outside `mail/`. The redaction work that shipped with #61 covers only the thrown `reason`: `PidgeyEmailMethod` rebuilds the message from the error code, the HTTP status and `possiblySent`, and drops all server text. The two sibling fields on the same log call were left untouched, which is why this issue was spawned.

A second consequence follows from the same shape: `MailService` cannot tell a template send from a direct send at the point where it logs, because `sendEmailTemplate` renders the template and then hands the rendered subject to `#send` as an ordinary `subject`. Any rule that wants to log the template name instead of the rendered subject has to close that gap.

Two facts about the current code shape decide most of the design:

1. `#send` derives `const reason = err instanceof Error ? err.message : String(err)` and logs it. The thrown message is a separate field from `to` and `subject`, and redacting the latter two does not touch it. The `native` method puts raw recipient addresses inside that message, so this issue also masks them at the source — see **Resolved decisions, D1**.
2. `#send` runs `this.#assertSendable(params, from)` **after** the `debug` line. A request that dies on `mail: 'to' is required` has therefore already written the address to the log. Masking at derivation time, before the `debug`, covers that case for free.

## Current behaviour (reference)

Read at `main` = `dd8eb10910eae9f03966e3c18d7cec5cdf780dd7`.

| Location | Behaviour today |
|---|---|
| [backend/src/mail/mail.service.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.service.ts) | `#send(params: SendEmailParams, method: string)` computes `from`, then logs `debug('email enabled; sending', { context: 'MailService', to: params.to, subject: params.subject, method })`: full recipient address and full subject. |
| [backend/src/mail/mail.service.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.service.ts) | The `catch` in `#send` derives `reason` from the thrown message, logs `error('mail send failed', { context: 'MailService', to, subject, method, reason })`, then rethrows the original error unchanged. `to` and `subject` are written verbatim. |
| [backend/src/mail/mail.service.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.service.ts) | `sendEmailTemplate` calls `renderTemplate(...)` and then `this.#send({ to: params.to, subject, body: text, html, from: params.from, method: params.method }, plan.method)`. The template name never reaches `#send`, so the rendered subject is indistinguishable from a caller-supplied one. |
| [backend/src/mail/mail.service.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.service.ts) | `#skip(method, logAttrs)` logs `debug('email disabled; skipping send', { context: 'MailService', method, ...logAttrs })`. `sendEmail` passes `{ to, subject }`; `sendEmailTemplate` passes `{ to, template }`. The recipient is raw on this path too. |
| [backend/src/mail/mail.service.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.service.ts) | `#assertSendable` runs inside `#send`, after the `debug` line and before `#deliver`: it throws `mail: 'to' is required` for a blank `to`, and `mail: header field contains a newline` for `\r`/`\n` in `to`, `subject` or the effective `from`. |
| [backend/src/mail/mail.method.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.method.ts) | `NativeEmailMethod.deliver` throws `` mail: recipient rejected: ${info.rejected.join(', ')} `` when every recipient is refused. That message carries real recipient addresses and becomes `reason`. |
| [backend/src/mail/mail.tokens.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.tokens.ts) | `MAIL_METHOD_NAMES = ['native', 'pidgey'] as const`. `MailMethodName` is the union of those values. |
| [backend/src/core/logger.service.ts](https://github.com/darthjee/citadel/blob/main/backend/src/core/logger.service.ts) | `debug`/`info`/`warn`/`error(message, attributes?)` with `attributes: Record<string, unknown>`. `write` calls `resolveAttributes`, which merges the active request's `requestId` (caller keys win) and returns the object unchanged otherwise, then hands it to a `console.*` writer. There is no field-level redaction anywhere in the logger. Threshold comes from `CITADEL_PLACEHOLDER_LOG_LEVEL`, default `info`. |
| [backend/src/core/log-context.ts](https://github.com/darthjee/citadel/blob/main/backend/src/core/log-context.ts) | `LogContext` is an attribute-binding wrapper (`new LogContext(logger, { userId })`) forwarding to the wrapped logger. No masking, hashing or sensitive-field list. |
| [backend/src/auth/events/password-recovery-requested.listener.ts](https://github.com/darthjee/citadel/blob/main/backend/src/auth/events/password-recovery-requested.listener.ts) | Already redacted: logs only `userId` and `messageId` on success, and `userId` plus `reason` at `warn` on failure. Never the address, the subject, the token or the reset link. |
| [docs/agents/modules/mail.md](https://github.com/darthjee/citadel/blob/main/docs/agents/modules/mail.md) | The **Logging** section states: "On send failure: one `error` line with the recipient, subject, and resolved `method`. Message `body`/`html` and credentials are never logged", and, for the disabled path, "one `debug` line with the recipient, resolved `method`, and either the `subject` (`sendEmail`) or the `template` name". It documents the leak as intended behaviour. |
| [docs/agents/modules/mail.md](https://github.com/darthjee/citadel/blob/main/docs/agents/modules/mail.md) | The **Send methods** section already fixes an analogous rule for another field: "`MAIL_CONFIG` holds the SMTP credentials (`transport.auth.user` / `transport.auth.pass`): it must never be logged or serialised." |
| [docs/agents/specs/pidgey/security.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/security.md) | Scoped by its own opening line, "Rules for the pidgey module." The **Redaction** section fixes the rule for thrown errors only: "Server text is dropped from every thrown error: it may contain the recipient address, and callers log the `reason` of a failure." It says nothing about the fields the caller adds next to `reason`. |
| [docs/agents/architecture/backend.md](https://github.com/darthjee/citadel/blob/main/docs/agents/architecture/backend.md) | No logging, PII or redaction section exists. The **Error responses** section covers only the client-facing side ("the real message and stack are logged through `LoggerService#error('unhandled exception', ...)` and never sent to the client"), and logs Express client errors at `debug` "so anonymous clients cannot flood the error log". |
| [docs/agents/architecture/security.md](https://github.com/darthjee/citadel/blob/main/docs/agents/architecture/security.md) | No general rule about what may be logged. Contains one data-class-specific precedent, about organization names: "Names are never logged." |
| [backend/src/mail/tests/mail.service.spec.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/tests/mail.service.spec.ts) | Fixtures: `validParams` has `to: 'user@example.com'`, `subject: 'Subject line'`, `body: 'PLAIN_BODY_SECRET'`; `templateParams` has the same `to`, `template: 'welcome'`, `variables: { name: 'Sam' }`; the `welcome` template renders the subject `Hi Sam`. The suite is parameterised by `describe.each(entryPoints)`, and each entry point carries `skipLogAttr` — `{ subject: 'Subject line' }` for `sendEmail`, `{ template: 'welcome' }` for `sendEmailTemplate`. |
| [backend/src/mail/tests/mail.service.spec.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/tests/mail.service.spec.ts) | Three existing assertions conflict with this change and must be updated: `logs a debug line confirming the enabled flag check passed before sending` expects `to: 'user@example.com'` **and** `subject: sentSubject` on the `debug` line; `skips the send, logs a debug line carrying the method and never touches a method` expects the raw `to` plus `skipLogAttr`; `propagates the rejection naming the rejected recipient` expects `.rejects.toThrow('user@example.com')`, which is the `reason` path covered by **Open question 1**. |
| [backend/src/mail/tests/mail.service.spec.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/tests/mail.service.spec.ts) | Existing non-leak coverage is body-only: `does not leak the bodies into the failure log` and `rejects with the same error and logs the method without leaking the bodies` assert that `PLAIN_BODY_SECRET` and `HTML_BODY_SECRET` are absent from the logged attributes. No assertion covers `to` or `subject`. |

## Expected Behavior

- A failed send no longer writes the full recipient address to the `to` attribute of the log line; it carries the masked form.
- A failed send no longer writes the subject to the logs. On a template send the log carries `template: '<name>'` instead; on a direct send the field is absent.
- The pre-send `debug('email enabled; sending')` line follows the same rules, so the address is not leaked earlier in the same request — including when the request subsequently dies on a guard.
- The log line still lets an operator correlate a failure: `method`, the masked recipient, and either the template name or nothing in place of the subject.
- A multi-recipient `to` still shows one masked entry per recipient, in the original order.
- A malformed or blank `to` never breaks the log path and never appears verbatim.
- The `native` recipient-rejected error names the rejected recipients in masked form only, so no raw address reaches `reason` on any shipped method (`pidgey` already strips server text since #61). This also covers the password-recovery listener, which logs `reason` at `warn`.
- The disabled-path `debug` line follows the same rules as the enabled path: masked `to`, `template` on a template send, no `subject`.
- The original error is still rethrown by `#send` unchanged and `reason` is still derived the same way, so callers keep deciding whether a failure is fatal.
- Nothing changes for a successful send, for the guards, for the template rendering, for `MailConfig`, for `registerMethod`, for `onApplicationBootstrap`, or for the `EmailMethod` implementations other than the masked addresses in the `native` rejection message.
- The password-recovery listener keeps logging only `userId`, `messageId` and `reason`.

## Solution

A pure masking helper in its own file, a correlation field threaded from `sendEmailTemplate` into `#send`, the same masking applied to the disabled-path `#skip` line, and the `native` rejection message masked at its source.

```ts
// backend/src/mail/mask-address.ts

/** Masks one address, keeping the first character of the local part and the whole domain. */
export function maskAddress(address: string): string;

/** Masks a comma-separated recipient list, preserving count and order. */
export function maskRecipients(to: string): string;
```

```ts
// backend/src/mail/mail.service.ts

/** Where a send came from, when the caller can name it. */
type SendOrigin = { template?: string };

async #send(
  params: SendEmailParams,
  method: string,
  origin: SendOrigin = {},
): Promise<SendEmailResult> {
  const from = params.from ?? this.config.from;
  const to = maskRecipients(params.to);
  const correlation = origin.template === undefined ? {} : { template: origin.template };

  this.logger.debug('email enabled; sending', {
    context: 'MailService',
    to,
    ...correlation,
    method,
  });

  this.#assertSendable(params, from);

  try {
    return await this.#deliver(params, from, method);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    this.logger.error('mail send failed', {
      context: 'MailService',
      to,
      ...correlation,
      method,
      reason,
    });
    throw err;
  }
}
```

```ts
// backend/src/mail/mail.method.ts — NativeEmailMethod.deliver

if (info.rejected?.length && !info.accepted?.length) {
  throw new Error(`mail: recipient rejected: ${info.rejected.map(String).map(maskAddress).join(', ')}`);
}
```

```ts
// backend/src/mail/mail.service.ts — disabled path

// sendEmail
this.#resolveSendPlan(params.method, { to: maskRecipients(params.to) });
// sendEmailTemplate
this.#resolveSendPlan(params.method, { to: maskRecipients(params.to), template: params.template });
```

### Semantics

1. Masking happens at log time only. `#assertSendable`, `#deliver` and the resolved `EmailMethod` keep receiving the raw `to`, `subject` and `from`; the transport sees the real recipient.
2. `maskRecipients(to)` splits the raw value on `,`, trims each part, masks each part with `maskAddress`, and joins the results with a literal `, ` — count and order are preserved, so an operator can still tell one recipient from three.
3. `maskAddress(address)` splits at the last `@`, keeps the first character of the local part, appends the literal `***`, and then `@` followed by the domain verbatim: `user@example.com` becomes `u***@example.com`. The domain is kept because it identifies the receiving mail system for an operator.
4. A local part with exactly one character keeps that character and still appends `***`, so `a@example.com` becomes `a***@example.com`.
5. A display-name form is reduced to the address inside the angle brackets before masking: `Jessica <jessica@example.com>` becomes `j***@example.com`. The display name is dropped rather than masked, because it is free text and usually also personal data.
6. A part with no `@`, with an empty local part, or with an empty domain becomes the fixed placeholder `***`. The helper never throws and never falls back to the raw value.
7. The `subject` field disappears from both lines that `#send` writes. On a template send the correlation arrives as `template: '<name>'`; on a direct `sendEmail` send neither field is emitted.
8. `sendEmailTemplate` passes `{ template: params.template }` as the third argument of `#send`; `sendEmail` passes nothing, so its call site is unchanged. The name is the raw template name, before rendering, so its value space is bounded by the template registry and it never contains user data.
9. `#send`'s handling of `reason` is untouched: same derivation from the thrown error, same rethrow of the original error. The leak inside `reason` is closed at its source instead: `NativeEmailMethod.deliver` masks each entry of `info.rejected` with `maskAddress` before building its message (`mail: recipient rejected: u***@example.com`). The message prefix, the error type and the throw condition are unchanged. Entries are coerced with `String(...)` first, so a non-string entry can never make the mask throw.
10. The level, the message and the remaining attributes are unchanged: `error('mail send failed', ...)`, `context: 'MailService'`, `method` always present. Only `to` changes its value and `subject` leaves.
11. The disabled path follows the same rules: `#skip`'s `debug('email disabled; skipping send')` line carries the masked `to`, `template: '<name>'` on a template send, and no `subject` on a direct send. `#resolveSendPlan` and `#skip` keep their signatures; only the attributes the two public entry points pass in change.

### Resulting log shape

```text
# template send, connection failure
mail send failed { context: 'MailService', to: 'u***@example.com', template: 'password-recovery', method: 'native', reason: 'connect ECONNREFUSED' }

# template send, recipient rejected by native — reason is masked at the source
mail send failed { context: 'MailService', to: 'u***@example.com', template: 'password-recovery', method: 'native', reason: 'mail: recipient rejected: u***@example.com' }

# direct send
mail send failed { context: 'MailService', to: 'u***@example.com', method: 'native', reason: 'connect ECONNREFUSED' }

# email disabled, template send / direct send
email disabled; skipping send { context: 'MailService', method: 'native', to: 'u***@example.com', template: 'password-recovery' }
email disabled; skipping send { context: 'MailService', method: 'native', to: 'u***@example.com' }
```

## Resolved decisions

Both open questions from the first draft are decided in favour of closing every address leak in `mail/` in one change.

### D1 — the `reason` path on `native`: mask at the source

`NativeEmailMethod.deliver` threw `` mail: recipient rejected: ${info.rejected.join(', ')} `` and `#send` copies that message into `reason`, so masking `to` alone would still leak the full address on a recipient rejection. It now maps each rejected entry through `maskAddress`.

- Chosen over deferring to a sibling issue because the helper this issue introduces already does the work; the change is one line in `mail.method.ts` plus one spec. Deferring would ship a documented, known leak.
- It keeps the rule "a method owns its own error text", the same rule #61 applied to `pidgey`: masking `reason` inside `MailService` was rejected because `MailService` cannot know where in a free-form message an address sits.
- It also closes the leak for every other consumer of the thrown message, notably the password-recovery listener, which logs `reason` at `warn`.
- Cost: the thrown message is observable and changes from the raw to the masked address. Only tests assert on it; no caller parses it.

### D2 — the disabled-path `#skip` line: same rules

`#skip` logs the raw recipient when email is disabled. It now receives the masked `to`, and `sendEmail` stops passing `subject`, so the enabled and disabled paths log the same shape.

- Chosen over a follow-up issue because the change is a one-attribute edit at the two call sites of `#resolveSendPlan`, with the masking helper already in place. Leaving it would make the documentation have to record a non-uniform rule.
- The disabled path is the default in development and test environments, which is where verbose `debug` logs are most often shared, so it is not a lower-risk path.

## Design decisions

| Decision | Choice | Rationale |
|---|---|---|
| Masking strategy | Keep the first character of the local part, then `***`, then the domain verbatim | Keeps the address recognisable to the operator who already knows the account, while removing the identifying remainder. Hashing was rejected: it removes the ability to eyeball a ticket against a user record without a second lookup tool. |
| Subject handling | Replaced by `template: '<name>'` on template sends, absent on direct sends | On a template send the name is a closed vocabulary from the registry and carries no user data. On a direct send there is nothing safe to put in its place, so the field is dropped rather than replaced by a placeholder that would suggest a value exists. |
| Correlation field name | `template`, not a reused `subject` key | A field named `subject` holding a template name would be actively misleading in a log query. |
| Where `#send` learns the template name | New optional third parameter, `origin: SendOrigin` | `#send` cannot infer it: by the time it is called, the rendered subject has already replaced the template. An optional parameter keeps `sendEmail`'s call site unchanged. |
| Where the mask lives | A pure module, `backend/src/mail/mask-address.ts`, exporting `maskAddress` and `maskRecipients`, with its own spec | Keeps `MailService` small, makes the rule testable without constructing a service, and lets `#skip` (D2) and `NativeEmailMethod` (D1) reuse the same helper. `core/` was rejected: `LoggerService` and `LogContext` have no redaction mechanism today, and the module that knows which fields are sensitive is the one that should own the rule. |
| Failure of the mask itself | Impossible by construction: every unexpected input returns `***` | The helper runs on the log path of a delivery failure. A throw there would replace the real failure with a formatting error, which is worse than a coarse mask. |
| Scope | Every log line in `mail/` that carries a recipient: the pre-send `debug`, the failure `error`, the disabled-path `debug`, plus the `native` rejection message that feeds `reason` | Each of them writes the address today; fixing a subset would leave the leak one line away in the same module. |
| Domain retention | The domain is logged verbatim | Accepted trade-off: the domain identifies the receiving mail system and is what an operator needs to diagnose delivery. On a personal vanity domain it narrows identity, but combined with a one-character local part it is not the full address. Hashing or dropping the domain was rejected for the same reason hashing the whole address was. |
| Log-attribute compatibility | `subject` removed and `template` added without a transition period | A repository search finds no alert, dashboard or Navi config keyed on these attributes, and Citadel ships as a template with no production deployment. The message strings and levels, which are what alerting would key on, are unchanged. |
| Log level | Stays `error`, message stays `mail send failed` | Operator behaviour and any alerting on that message string are preserved; only the attribute values change. |

### Edge cases (pinned)

- **`to` with no `@`** (`user`, `not-an-address`) → `***`.
- **`to` with an empty local part** (`@example.com`) → `***`.
- **`to` with an empty domain** (`user@`) → `***`.
- **Blank `to`** → `***` on the `debug` line; the guard then throws `mail: 'to' is required` as today, so the failure log is not reached. Before this change the raw address was already written by that point.
- **Multiple recipients** (`a@x.com, b@y.com`) → `a***@x.com, b***@y.com`.
- **Trailing or doubled commas** (`a@x.com, , b@y.com`) → the empty part becomes `***`, so the count of logged entries still matches the count of parts.
- **Display name** (`Jessica <jessica@example.com>`) → `j***@example.com`.
- **Two addresses that mask identically** (`user@x.com` and `ursula@x.com`) → both log as `u***@x.com`. Accepted: the log is a correlation aid, not an audit record, and the real recipient is still visible to the transport.
- **Header-injection guard** → unchanged and still evaluated on the raw `subject` and raw `from`. Masking cannot bypass it because it happens on the log attributes, and the guard reads the original `params`.
- **Disabled path** → same masking and `template` rule as the enabled path; see D2.
- **Comma inside a quoted display name** (`"Doe, Jane" <jane@x.com>`) → splitting on `,` yields `"Doe` (no `@`, becomes `***`) and `Jane" <jane@x.com>` (becomes `j***@x.com`), logged as `***, j***@x.com`. The count is off by one, but nothing leaks. Accepted rather than adding an RFC 5322 address parser.
- **Semicolon-separated list** (`a@x.com; b@y.com`) → not split; the last `@` wins, giving `a***@y.com`. Nothing beyond one character and a domain leaks. Accepted: `,` is the separator `SendEmailParams.to` documents.
- **Non-ASCII first character** (`émile@x.com`) → the first character is taken by code point (`[...local][0]`), not by UTF-16 unit, so a surrogate pair is never split: `é***@x.com`.
- **Non-string entry in `info.rejected`** → coerced with `String(...)` before masking; a value with no `@` becomes `***`.

## Implementation notes

- **No configuration.** Nothing here reads the environment, so no `CITADEL_PLACEHOLDER_*` variable is added and `docs/agents/environment-variables.md` is untouched. The mask format is a constant in the module.
- **No public API change.** `sendEmail`, `sendEmailTemplate`, `registerMethod`, `onApplicationBootstrap`, `SendEmailParams`, `SendEmailTemplateParams`, `SendEmailResult`, `EmailMethod`, `MailConfig` and `MailMethodName` all keep their signatures. `#send` is private and gains an optional parameter only.
- **Ordering is load-bearing.** The existing sequence inside `#send` must not change: `from` derivation, `debug`, `#assertSendable`, `#deliver`, `catch`, `error`, rethrow. The only insertion is the masked `to` and the `correlation` object, both computed before the `debug` line.
- **One computation per call.** `maskRecipients` is called once at the top of `#send` so both lines log the same string and the split is not re-run on the failure path.
- **No new dependency.** The helper is pure string work: no crypto, no library, no `Intl`.
- **Untouched on purpose.** `mail.module.ts`, `mail.config.ts`, `mail.tokens.ts`, `render-template.ts`, `template-registry.ts`, `backend/src/core/logger.service.ts`, `backend/src/core/log-context.ts` and the listener.
- **No global logging rule exists to hook into.** `docs/agents/architecture/backend.md` has no logging, PII or redaction section, and `docs/agents/architecture/security.md` has only a data-class-specific precedent ("Names are never logged", about organization names). The nearest governing statement is `docs/agents/specs/pidgey/security.md`'s **Redaction**, which is explicitly scoped to the pidgey module. This issue therefore establishes the rule for `mail/` rather than inheriting one; a repo-wide rule is out of scope.
- **Documentation ships in the same PR.** The **Logging** section of `docs/agents/modules/mail.md` currently documents the leak as intended behaviour and must instead state: the recipient is logged masked, the subject is never logged, a template send logs the template name, and the same rules apply to the pre-send `debug` line. The disabled-path line follows the same rules, and the **Send methods** section (or wherever `native`'s errors are described) must state that the recipient-rejected message names the rejected recipients in masked form.
- **Ecosystem note.** `docs/agents/specs/pidgey/security.md`'s **Redaction** section stays as written — it is scoped to pidgey's thrown errors; the `native` equivalent is documented in `docs/agents/modules/mail.md`. If the team wants the rules in one place later, the cross-reference belongs to the docs change, not to this implementation.
- **Out of scope.** Any change to the log level or message strings; a structured audit record of successful sends; the listener, which is already redacted; a repo-wide logging policy.

## Testing

Framework: Jest through the backend suite, unit specs under `backend/src/mail/tests/`, no database. Per `docs/agents/architecture/backend.md`, unit specs use plain `jest.fn()` doubles and instantiate the service directly, with no `TestingModule`. Run through the container: `docker-compose run --rm citadel_placeholder_tests yarn test`.

### New: `backend/src/mail/tests/mask-address.spec.ts`

Unit specs for the two helpers, with no fake services:

- `maskAddress('user@example.com')` → `u***@example.com`.
- `maskAddress('a@example.com')` → `a***@example.com` (one-character local part keeps its character).
- `maskAddress('user@mail.example.co.uk')` → `u***@mail.example.co.uk` (splits at the last `@`; a dotted domain survives intact).
- `maskAddress('Jessica <jessica@example.com>')` → `j***@example.com` (display name dropped).
- `maskAddress('user')`, `maskAddress('@example.com')`, `maskAddress('user@')`, `maskAddress('')` → `***`, and none of them throws.
- `maskRecipients('a@x.com, b@y.com')` → `a***@x.com, b***@y.com` (order preserved, one entry per recipient).
- `maskRecipients('a@x.com, , b@y.com')` → `a***@x.com, ***, b***@y.com` (empty part becomes the placeholder).
- `maskRecipients('  a@x.com  ')` → `a***@x.com` (surrounding whitespace trimmed).
- `maskRecipients('')` → `***`.
- `maskAddress('émile@x.com')` → `é***@x.com` (first character by code point).
- `maskRecipients('"Doe, Jane" <jane@x.com>')` → `***, j***@x.com` (pinned behaviour, no leak).

### Updated: `backend/src/mail/tests/mail.method.spec.ts`

- `rejects with an error naming the rejected recipient` — now expects `mail: recipient rejected: u***@example.com`, and asserts the raw `user@example.com` is absent from the message.
- New: with two rejected recipients and none accepted, the message is `mail: recipient rejected: a***@x.com, b***@y.com`.

### Extended: `backend/src/mail/tests/mail.service.spec.ts`

The suite already builds the service as `new MailService(config, fakeMethods, fakeTemplates, logger)` with `logger` an object of `jest.Mock`s, and already reaches into `logger.error.mock.calls[0]` for attribute assertions. The new cases should extend the existing `describe.each(entryPoints)` block, whose `skipLogAttr` already encodes the `subject`-versus-`template` distinction this issue introduces.

**Tests that must be updated, not just added:**

- `logs a debug line confirming the enabled flag check passed before sending` — it currently expects `to: 'user@example.com'` and `subject: sentSubject`. It becomes `to: 'u***@example.com'`, with `subject` replaced by `template: 'welcome'` on the `sendEmailTemplate` entry point and absent on the `sendEmail` entry point.
- `skips the send, logs a debug line carrying the method and never touches a method` — expects the masked `to: 'u***@example.com'`; `skipLogAttr` for `sendEmail` becomes `{}` (no `subject`), while `sendEmailTemplate` keeps `{ template: 'welcome' }`.
- `propagates the rejection naming the rejected recipient` — it mocks `deliver` directly, so it only proves pass-through; update its fixture to the masked message (`mail: recipient rejected: u***@example.com`) so the suite does not model the old leaking shape.

**New cases:**

- On a delivery failure through `sendEmail`, the `mail send failed` attributes contain `to: 'u***@example.com'` and no `subject` key at all.
- On a delivery failure through `sendEmailTemplate`, the attributes contain `to: 'u***@example.com'` and `template: 'welcome'`, and no `subject` key.
- Regression: the raw address does not appear anywhere in the serialised attributes — `expect(JSON.stringify(attrs)).not.toContain('user@example.com')`. This mirrors the existing `PLAIN_BODY_SECRET` assertions and extends them to the address.
- Regression: the raw subject does not appear — `expect(JSON.stringify(attrs)).not.toContain('Subject line')`. For the template entry point the rendered subject is `Hi Sam`, so assert on that too, using the same `sentSubject` the entry-point table already provides.
- On a multi-recipient send, `to` is `'a***@x.com, b***@y.com'`.
- The pre-send `debug('email enabled; sending')` line carries the masked `to`, the same `template` presence rule, and no `subject`.
- A blank `to` still rejects with `mail: 'to' is required`, and the `debug` line that preceded it carries `***`, not the raw value.
- Unchanged behaviour guards: `reason` is still the thrown message on an `Error` and the stringified value on a non-`Error` rejection; the original error is still rethrown by identity; `method` is still present; the bodies still never appear.
- Unchanged guard behaviour: a newline in `to`, `subject` or `from` still rejects with `mail: header field contains a newline`, with the transport never called.
- The disabled path: the `email disabled; skipping send` attributes contain the masked `to`, no `subject`, and `template` only on the template entry point; the raw address and subject never appear in the serialised attributes.
