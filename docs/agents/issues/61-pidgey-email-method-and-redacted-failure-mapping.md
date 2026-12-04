# Issue: Pidgey: email method and redacted failure mapping

## Problem

`backend/src/mail/` reaches the outside world through a single seam, `EmailMethod` (`deliver(message: EmailMethodMessage): Promise<EmailMethodResult>`), and today only one implementation exists: `NativeEmailMethod`, wrapping a nodemailer transporter. `MailService` resolves `params.method ?? config.method`, validates the name against a registry, and delegates. Mail content can carry password-recovery links, so any error that escapes `deliver` reaches a logger, and whatever it carries is written down.

This issue adds the second implementation, `PidgeyEmailMethod`, backed by `pidgey-client`, together with the rule that decides what a failure is allowed to say. The risk is not the happy path — it is a provider error carrying the recipient address, the token or the SMTP reply and reaching `MailService`'s `logger.error('mail send failed', { reason })`, where `reason` is the thrown message.

Two facts about the current code shape decide most of the design:

1. `MailService` logs the thrown `message` of the failure (`const reason = err instanceof Error ? err.message : String(err)`), so the thrown message is the only text that leaks. A redacted message is therefore sufficient; there is no need to invent an error class with hidden fields.
2. `MailService` already owns method resolution and rejects an unregistered name with `mail: unknown method: <name>`. "Registered but not configured" is a different condition, and `NativeEmailMethod` answers it in its own `deliver`. `PidgeyEmailMethod` mirrors that, which is why this issue also corrects the wording of `mail-changes.md`.

## Current behaviour (reference)

| Location | Behaviour today |
|---|---|
| [backend/src/mail/mail.method.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.method.ts) | Declares `EmailMethodMessage` (`from`, `to`, `subject`, `text`, `html?`), `EmailMethodResult` (`messageId?`) and the `EmailMethod` seam. `NativeEmailMethod` is the only implementation; it returns `{ messageId: info.messageId }` and throws `mail: recipient rejected: <list>` when every recipient is refused. |
| [backend/src/mail/mail.service.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.service.ts) | `#resolveSendPlan` resolves `params.method ?? this.config.method` and calls `#assertKnownMethod`, which throws `mail: unknown method: <name>` for a name absent from the registry — before the enabled check, so an unknown name throws even with email disabled. `#deliver` awaits `resolved.deliver({ from, to, subject, text, html })` and destructures `messageId` into `{ status: 'sent', method, messageId }`. `#send` catches, derives `reason` from the thrown message, logs `to`, `subject`, `method` and `reason`, and rethrows the original error unchanged. |
| [backend/src/mail/mail.tokens.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.tokens.ts) | `MAIL_METHOD_NAMES = ['native'] as const`; `MailMethodName` is derived from it. It is the single source for both the config validation and the registry. |
| [backend/src/mail/mail.config.ts](https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.config.ts) | `buildMailConfig` resolves and validates the method on both the enabled and the disabled path, and produces the shared `mail: ... the following are missing/invalid: <names>` shape. `readTrimmed` and `throwIfInvalid` are the two helpers that [pidgey-module.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/pidgey-module.md) requires to be exported and shared with `pidgey.config.ts`. As read on `main`, `throwIfInvalid` is declared without `export`, so that export is part of #60, not of this issue; see Implementation notes. |
| [docs/agents/specs/pidgey/pidgey-module.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/pidgey-module.md) | Sections "Email method" and "Failure mapping" already state the contract this issue implements: the constructor takes `Pick<PidgeyClient, 'send'> | null`, `from` is dropped, `{}` is resolved, a replayed result counts as sent, a `null` client throws `mail: pidgey method is not configured`, and a client failure throws `mail: pidgey send failed: <code> (status <statusCode>, possiblySent <bool>)` or the same without the status part. |
| [docs/agents/specs/pidgey/security.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/security.md) | Sections "Token", "Retries and idempotency" and "Redaction" fix the constraints: the token is never logged and never part of a thrown message; the module never logs the client or the config; `retryAmbiguous` and `allowInsecureHttp` are never set; only code, status and `possiblySent` are exposed; `PidgeyError.body` is never read. |
| [docs/agents/specs/pidgey/mail-changes.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/mail-changes.md) | Says that an override to the "registered but unconfigured method" throws `mail: <name> method is not configured`, without naming who throws it, while also documenting that `NativeEmailMethod.deliver` throws `mail: native method is not configured` for a `null` transporter. The two statements describe the same mechanism from different sides; see "Ownership of the not-configured message" below. |
| [docs/agents/external/pidgey-nodejs/errors.md](https://github.com/darthjee/citadel/blob/main/docs/agents/external/pidgey-nodejs/errors.md) | `PidgeyError` exposes `code` (always), `message` (always, non-enumerable), `statusCode` (only with an HTTP response), `details` (only on validation), `smtp` (only when the server replied) and `possiblySent` (always). `body` and `bodyTruncated` are non-enumerable and read on purpose. Client-local codes include `CLIENT_CONFIGURATION`, `NETWORK_ERROR`, `INVALID_RESPONSE` and `ABORTED`, and neither the code set nor the server's is closed. |
| [docs/agents/external/pidgey-nodejs/sending.md](https://github.com/darthjee/citadel/blob/main/docs/agents/external/pidgey-nodejs/sending.md) | `client.send(message, { signal, idempotencyKey })` accepts exactly `to`, `subject`, `text` and `html`; any other key is dropped without an error. The result is the API body plus `replayed`, and does not promise a `messageId`. An empty string counts as absent for `text` and `html`. |
| [docs/agents/specs/pidgey/tooling.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/tooling.md) | `pidgey-client` is pinned to `0.1.0` and is ESM-only, so Jest needs the `.js` transform and the `transformIgnorePatterns` exception added by #58 before any spec can import it. Node.js floor is 22.12. |

## Expected

- `PidgeyEmailMethod` implements `EmailMethod`, lives in `backend/src/pidgey/pidgey-email.method.ts` and is constructible with `null` or with an object exposing only `send`.
- `deliver` sends exactly `to`, `subject`, `text` and `html`; `from` never reaches the client, and no fifth key appears in the payload.
- A successful send resolves `{}`; no `messageId` is produced, and `replayed: true` resolves the same way as `replayed: false`.
- A `null` client throws `mail: pidgey method is not configured`.
- A `PidgeyError` throws the documented message with the status part when `statusCode` is present and without it when it is absent.
- Any other error throws `mail: pidgey send failed: UNKNOWN (possiblySent true)`.
- The thrown message never contains the token, the recipient address, the subject, the provider's `message`, `details`, `body` or `smtp` reply, and the thrown error has no `cause`.
- `MAIL_METHOD_NAMES`, `mail.service.ts`, `mail.method.ts` and `mail.config.ts` are unchanged by this issue.
- `mail-changes.md` no longer attributes the not-configured message to `MailService`.
- `pidgey-module.md` lists the `null` client case among the required tests of `pidgey-email.method.spec.ts`.
- A `code` that is absent or not code-shaped is reported as `UNKNOWN`; `pidgey-module.md` "Failure mapping" says so.

## Proposal

Target file: `backend/src/pidgey/pidgey-email.method.ts`, with its spec at `backend/src/pidgey/tests/pidgey-email.method.spec.ts`.

```ts
import { PidgeyError, type PidgeyClient } from 'pidgey-client';

import type {
  EmailMethod,
  EmailMethodMessage,
  EmailMethodResult,
} from '../mail/mail.method.js';

/** Thrown when the method is registered but no client was built. */
const NOT_CONFIGURED = 'mail: pidgey method is not configured';

/** Reported in place of `PidgeyError.code` for anything that is not a PidgeyError, or whose code is not code-shaped. */
const UNKNOWN_CODE = 'UNKNOWN';

/** Shape of a code that may be echoed: upper-case identifier, at most 64 chars. Not a list of known codes. */
const CODE_SHAPE = /^[A-Z][A-Z0-9_]{0,63}$/;

/** The four fields `client.send` understands; `from` is deliberately absent. */
interface PidgeySendPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * {@link EmailMethod} backed by `pidgey-client`. Every failure is re-thrown as a
 * fresh `Error` carrying only the code, the HTTP status and `possiblySent`.
 */
export class PidgeyEmailMethod implements EmailMethod {
  private readonly client: Pick<PidgeyClient, 'send'> | null;

  constructor(client: Pick<PidgeyClient, 'send'> | null) {
    this.client = client;
  }

  async deliver(message: EmailMethodMessage): Promise<EmailMethodResult> {
    const client = this.client;

    if (!client) {
      throw new Error(NOT_CONFIGURED);
    }

    const payload: PidgeySendPayload = {
      to: message.to,
      subject: message.subject,
      text: message.text,
      ...(message.html === undefined ? {} : { html: message.html }),
    };

    try {
      await client.send(payload);
    } catch (error) {
      throw new Error(toFailureMessage(error));
    }

    return {};
  }
}

/** Builds the redacted message; never reads `message`, `details`, `body`, `smtp` or `cause`. */
function toFailureMessage(error: unknown): string {
  if (!(error instanceof PidgeyError)) {
    return `mail: pidgey send failed: ${UNKNOWN_CODE} (possiblySent true)`;
  }

  const possiblySent = Boolean(error.possiblySent);
  const status = typeof error.statusCode === 'number' ? `status ${error.statusCode}, ` : '';

  return `mail: pidgey send failed: ${safeCode(error.code)} (${status}possiblySent ${possiblySent})`;
}

/** Echoes a code only when it is code-shaped; anything else (absent, free text, too long) becomes UNKNOWN. */
function safeCode(code: unknown): string {
  return typeof code === 'string' && CODE_SHAPE.test(code) ? code : UNKNOWN_CODE;
}
```

### Semantics

1. The constructor stores whatever it is given. A `null` client is a valid state, not a construction error: the method is registered in every boot state, including email disabled and email enabled with `native`.
2. `deliver` checks the client first and throws `mail: pidgey method is not configured` before touching the message. No payload is built and nothing from the message is validated.
3. The payload is a new object literal with exactly `to`, `subject`, `text` and, when defined, `html`. `from` is never copied: the sender is decided by the Pidgey SMTP connection, and `pidgey-client` would drop the key anyway.
4. `html` is omitted from the payload when `message.html` is `undefined`. An empty string is passed through, because `pidgey-client` treats an empty body as absent and reports the provider's own `VALIDATION_FAILED`; the method does not pre-validate.
5. `client.send` is awaited inside the `try`. A rejection and a synchronous throw from a fake or broken client take the same path.
6. On success the value of the send is discarded and `{}` is resolved. `EmailMethodResult.messageId` therefore stays `undefined`, and `MailService` returns `{ status: 'sent', method: 'pidgey', messageId: undefined }`. A result carrying `replayed: true` is not branched on and counts as sent, as the spec requires.
7. Every failure is re-thrown as a brand-new `Error` whose message is built by `toFailureMessage`. The original error object is not rethrown, not wrapped and not attached as `cause`.
8. `toFailureMessage` reads exactly three fields: `code`, `statusCode` and `possiblySent`. Nothing else from `PidgeyError` is touched, and no other field of any other error is touched.
9. A `PidgeyError` produces `mail: pidgey send failed: <code> (status <statusCode>, possiblySent <bool>)` when `statusCode` is a number, and `mail: pidgey send failed: <code> (possiblySent <bool>)` otherwise. `code` is echoed when it matches `CODE_SHAPE` (`^[A-Z][A-Z0-9_]{0,63}$`) and replaced by `UNKNOWN` otherwise. The code set is never restricted to a known list, because the library may add codes in a minor release; only its *shape* is checked, because a server-sourced code is free text as far as `pidgey-client` is concerned (it only checks `typeof code === 'string'`).
10. Anything that is not a `PidgeyError` — a `TypeError`, a thrown string, a thrown `null` — produces `mail: pidgey send failed: UNKNOWN (possiblySent true)`. See the pinned decision below for the `true`.
11. `deliver` never logs. The class holds no mutable state, so concurrent `deliver` calls share only the client, which `pidgey-client` documents as stateless between calls and safe for concurrent `send`.
12. `MAIL_METHOD_NAMES` is not touched. Registration happens through `MailService.registerMethod('pidgey', method)` in `PidgeyModule.onModuleInit`, which belongs to #62.

### Ownership of the not-configured message

`MailService` throws `mail: unknown method: <name>` for a name that is not in the registry. It has no notion of a method that is registered but unconfigured, and it must not gain one in this issue: the knowledge of "my provider was not built" lives with the provider. Therefore:

- `PidgeyEmailMethod.deliver` owns `mail: pidgey method is not configured`, symmetric with `NativeEmailMethod.deliver` owning `mail: native method is not configured` for a `null` transporter.
- `MailService` is not modified by this issue. A per-call override to `pidgey` while `native` is configured fails as a resolution error for the unknown name today, and as the method's own not-configured error once #62 widens `MAIL_METHOD_NAMES`.
- `mail-changes.md` is updated in the same PR, replacing the sentence that attributes the generic `mail: <name> method is not configured` to the mail module with one that names the throwing method. Proposed replacement text for the "Both methods always registered" section:

```text
With email enabled, a per-call `method` override to a registered method that has
no client or transporter throws that method's own error, raised inside its
`deliver`: `mail: pidgey method is not configured` or
`mail: native method is not configured`. `MailService` itself only rejects a name
that is not registered, with `mail: unknown method: <name>`.
```

## Design decisions

| Decision | Choice | Rationale |
|---|---|---|
| Error representation | A plain `Error` whose `message` is the full redacted string; the original error is discarded | `MailService` logs `err.message` and rethrows as-is, so a redacted message is both necessary and sufficient. A custom error class would add surface without changing what is logged. |
| Position of the not-configured check | Inside `PidgeyEmailMethod.deliver`, before building the payload | Keeps provider knowledge with the provider, mirrors `NativeEmailMethod`, and leaves `MailService` unchanged. `mail-changes.md` is corrected to say so. |
| Payload construction | A new object literal with four whitelisted keys, not a spread of the message | Guarantees `from` cannot leak through a future field, and makes the mapping visible in one place. |
| `html` when absent | Key omitted from the payload | `pidgey-client` treats an empty string as absent but has no documented rule for an explicit `undefined`; omitting the key cannot be misread. |
| Return value | `{}`, discarding the send result | The spec returns no `messageId` and pidgey does not promise one; branching on `replayed` would add a state with no observable difference, since a replay already counts as sent. |
| Code whitelist | No list of known codes; a shape check (`^[A-Z][A-Z0-9_]{0,63}$`) instead, falling back to `UNKNOWN` | The library adds client-local codes in minor releases and the server may add its own, so a list would turn a new code into `UNKNOWN`. But `pidgey-client@0.1.0` copies `error.code` from the server envelope after checking only that it is a string, so verbatim interpolation would let a misbehaving server put arbitrary text (an address, a token) into the logged message. The shape check keeps every real code and blocks free text. It also covers `code` being `undefined` (the constructor type is `code?: string`), which would otherwise print `undefined`. |
| Status detection | `typeof error.statusCode === 'number'`, not truthiness | Keeps the rule explicit and independent of how the client stores an absent field. |
| `possiblySent` coercion | `Boolean(error.possiblySent)` | `errors.md` states the field is always present and boolean, so a strict `=== true` comparison is either redundant or trips `no-unnecessary-boolean-literal-compare` once the type is `boolean`. `Boolean()` reads the same in both worlds. |
| Import style | One combined import: `import { PidgeyError, type PidgeyClient } from 'pidgey-client'` | `instanceof` needs the runtime binding; the inline `type` modifier keeps `PidgeyClient` type-only without a duplicate import statement. |
| Unknown-error `possiblySent` | `true` | See the pinned edge cases: an unrecognised error cannot prove nothing was delivered, and reporting `false` invites a silent duplicate. |

### Edge cases (pinned)

- **`client === null`** — throws `mail: pidgey method is not configured`. The message is not inspected first, so a malformed message with a `null` client still yields the not-configured error.
- **`message.html === undefined`** — the `html` key is absent from the payload.
- **`message.html === ''`** — the key is present with an empty string. The client may answer `VALIDATION_FAILED`; that becomes `mail: pidgey send failed: VALIDATION_FAILED (status 400, possiblySent false)`. No local validation, no special case.
- **`message.text === ''`** — passed through unchanged. Same reasoning: the provider decides.
- **`message.text === ''` and `message.html === undefined`** — no body at all. This is the most likely production 400: the client answers `VALIDATION_FAILED` with `details: ['text or html is required']`, and the thrown message is `mail: pidgey send failed: VALIDATION_FAILED (status 400, possiblySent false)`. The method does not detect it locally and `details` is discarded.
- **Synchronous throw from `client.send`** — the `await` is inside the `try`, so it is mapped like a rejection.
- **`PidgeyError` with `statusCode`** — status part present: `(status 409, possiblySent false)`.
- **`PidgeyError` without `statusCode`** — status part omitted: `(possiblySent false)`.
- **`PidgeyError` with `code` absent** — reports `UNKNOWN`, never the string `undefined`.
- **`PidgeyError` with a code that is not code-shaped** (lower case, spaces, `@`, over 64 chars) — reports `UNKNOWN`; the rest of the message (status, `possiblySent`) is kept.
- **`PidgeyError` with `possiblySent` absent or non-boolean** — coerced with `Boolean()`, so anything falsy reports `possiblySent false` and anything truthy reports `possiblySent true`.
- **Non-`PidgeyError`** — `UNKNOWN` with `possiblySent true`, unless a caller later decides otherwise.
- **Error carrying token and recipient in `message`, `details`, `body`, `smtp` and `cause`** — none of it appears in the thrown message, and the thrown error has no `cause`.
- **Replayed send** — resolves `{}`; no duplicate protection is claimed or added.
- **Concurrent `deliver` calls** — safe; the class has no mutable state.

## Implementation notes

- **Dependency and Jest.** `pidgey-client` is ESM-only and is imported for its runtime binding here (`PidgeyError`), not only for types. Nothing in this issue compiles or runs under Jest until #58 lands the `.js` transform and the `transformIgnorePatterns` exception. This issue is blocked by #58 for that reason, not for a type-level one.
- **Import specifiers.** The repo compiles with NodeNext: the relative import carries `.js` (`../mail/mail.method.js`), matching `mail.service.ts`. `PidgeyClient` uses the inline `type` modifier so the package is imported once.
- **Lint.** `backend/eslint.config.mjs` uses `tseslint.configs.recommended` (not the type-checked presets), so `no-unnecessary-boolean-literal-compare` is not active. `Boolean(error.possiblySent)` is kept anyway: it reads the same whether or not the type is strictly `boolean`, and survives a later move to type-checked linting. Import style: the inline `type` modifier in a combined import is already used in the repo (e.g. `src/core/jwt.guard.ts`).
- **Fake client shape.** `Pick<PidgeyClient, 'send'>` is the whole contract the class needs. A spec fake is an object with a single `send` returning a promise; no client construction, no token, no `baseUrl`.
- **`PidgeyError` construction in specs.** Confirmed against the installed `pidgey-client@0.1.0` (`lib/PidgeyError.js`): `new PidgeyError(message, { code, statusCode, details, smtp, possiblySent = false, body, bodyTruncated })`. Optional fields are set only when given (so `statusCode` is truly absent, not `undefined`), and `body`/`bodyTruncated` are non-enumerable. Specs build real instances with this constructor; no prototype tricks.
- **No `messageId`.** `SendEmailResult.messageId` becomes `undefined` for every `pidgey` send. Audited: the only consumer outside `backend/src/mail/` is `src/auth/events/password-recovery-requested.listener.ts`, which puts `result.messageId` into a `debug` log line. An `undefined` field there is harmless, so the listener is not changed.
- **Shared config helpers.** `readTrimmed` and `throwIfInvalid` are exported from `mail.config.ts` by #60, not here. As read on `main`, `throwIfInvalid` is declared without `export`. This issue does not depend on that change: `pidgey-email.method.ts` reads no configuration and imports nothing from `mail.config.ts`.
- **Pre-existing logging.** `MailService.#send` logs `to` and `subject` at error level alongside `reason`. That is out of scope here; it is noted for the read-only `security` review, because the redaction work in this issue does not cover it.
- **No logging in the class.** The security spec forbids logging the client or the config, and this class logs nothing at all, so there is nothing to redact on that path.
- **Widening is not here.** `MAIL_METHOD_NAMES` stays `['native']`, so `buildMailConfig` still rejects `pidgey` as an unknown method. The method is registered but not reachable through configuration until #62, which is exactly the ordering the spec requires.
- **Spec drift to reconcile (code shape).** `pidgey-module.md` "Failure mapping" currently says `<code>` is `PidgeyError.code`. In the same PR, change that bullet to: "`<code>` is `PidgeyError.code` when it matches `^[A-Z][A-Z0-9_]{0,63}$`, or `UNKNOWN` for any other error or for a missing or malformed code."
- **Spec drift to reconcile.** The "Required tests" list of `pidgey-email.method.spec.ts` in `pidgey-module.md` omits the `null` client case, although the "Email method" section of the same file requires it and this issue implements it. That list is updated in the same PR as `mail-changes.md`.
- **Documentation of the variables** belongs to #63; the two `pidgey/` documentation pages are not part of this issue.

## Testing

Framework: Jest with `@swc/jest`, plain unit spec, no `Test.createTestingModule`. Fake client only; no network.

`backend/src/pidgey/tests/pidgey-email.method.spec.ts`

- `deliver` forwards `to`, `subject`, `text` and `html` to `client.send` in a single call.
- `deliver` does not forward `from`, and the payload has exactly the expected keys.
- The payload omits `html` when `message.html` is `undefined`.
- `deliver` passes an empty `html` through unchanged.
- `deliver` resolves `{}` for a successful send — assert `messageId` is absent.
- `deliver` resolves `{}` when the client resolves a `replayed: true` result.
- A `PidgeyError` carrying `statusCode` throws `mail: pidgey send failed: NO_SMTP_CONNECTION (status 409, possiblySent false)`.
- A `PidgeyError` without `statusCode` throws `mail: pidgey send failed: NETWORK_ERROR (possiblySent true)`.
- A `PidgeyError` with `possiblySent: false` and one with `possiblySent: true` produce the two distinct messages.
- A non-`PidgeyError` (`TypeError`, thrown string, thrown `null`) throws `mail: pidgey send failed: UNKNOWN (possiblySent true)`.
- A client whose `send` throws synchronously produces the same mapped message as one that rejects.
- Redaction: a fake error carrying the token, the recipient address and marker strings in `message`, `details`, `body`, `smtp` and `cause` throws a message containing none of those markers, and the thrown error has no `cause`.
- A `PidgeyError` with no `code` throws `mail: pidgey send failed: UNKNOWN (...)`, never `undefined`.
- A `PidgeyError` whose `code` is free text (e.g. `'user@example.com rejected'`) or over 64 characters throws with `UNKNOWN` and keeps the status and `possiblySent` parts; a new well-shaped code (e.g. `SOME_FUTURE_CODE`) is echoed verbatim.
- A `null` client throws `mail: pidgey method is not configured`, and the fake-free case does not attempt a send.
- The not-configured error is thrown even when the message itself would be invalid.
- A message with `text: ''` and no `html` still reaches `client.send`; the spec asserts the payload was built, not that it was rejected locally.

Not in this file: the config resolver cases (owned by #60), the boot-state matrix (owned by #62), and `registerMethod`, its duplicate-registration error and the bootstrap check (extensions of `mail.service.spec.ts`, owned by #59).

## Context

- Epic: [#53](https://github.com/darthjee/citadel/issues/53). Spec issue: [#54](https://github.com/darthjee/citadel/issues/54).
- Feature spec folder, source of truth while it exists: [docs/agents/specs/pidgey/README.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/README.md).
- Owning module: `backend/src/mail/`, plus the new `backend/src/pidgey/`.
- Work-area map in the spec README assigns "`EmailMethod`, failure mapping" to this issue and "`MAIL_METHOD_NAMES` widening" plus "`PidgeyModule` wiring, boot-state matrix" to #62.
- Blocked by [#58](https://github.com/darthjee/citadel/issues/58) (dependency and Jest configuration).
- A change to a spec decision updates the spec in `docs/agents/specs/pidgey/` in the same PR; per the interview for this issue, `mail-changes.md` and the required-tests list in `pidgey-module.md` are included in that change.

## Enhancement review

Each concern was checked against the code on `main` and the installed `pidgey-client@0.1.0`.

- **Scope boundaries.** In scope: `backend/src/pidgey/pidgey-email.method.ts`, its spec, and the `mail-changes.md` / `pidgey-module.md` wording. Out of scope: `MailService`, `MAIL_METHOD_NAMES` (#62), config helpers (#60), the password-recovery listener (its `messageId` debug field becomes `undefined`, which is harmless) and the pre-existing `to`/`subject` error logging in `MailService.#send`, now tracked in #68.
- **Alternative solutions.** A custom error class with hidden fields was rejected, because `MailService` logs only `err.message`. A list of known codes was rejected because new codes would be lost. Interpolating the code verbatim was replaced by a shape check (see Design decisions).
- **Edge cases.** Added: `code` absent and `code` not code-shaped → `UNKNOWN`. The other pinned cases are unchanged.
- **Backward compatibility.** None broken: `MailService`, `mail.method.ts` and the config are untouched, and `pidgey` is not reachable through configuration until #62. `messageId` is `undefined` only for `pidgey` sends; its single external consumer is a debug log.
- **Testing strategy.** Specs build real `PidgeyError` instances with the documented constructor; new cases cover the code-shape fallback.
- **Performance & security.** No measurable cost (one regex on the failure path only). Security: the code-shape check closes the one path by which server-sourced free text could reach the logged message.
- **Unknown-error `possiblySent: true`.** Kept. `pidgey-client` itself reports `possiblySent: true` for timeouts and transport failures after a request may have left. An error the method cannot classify must not claim that nothing was delivered.
- **Spec drift.** Three edits ship in the same PR: the `mail-changes.md` not-configured sentence, the `null` client case in the `pidgey-module.md` required tests, and the code-shape rule in the `pidgey-module.md` "Failure mapping".
