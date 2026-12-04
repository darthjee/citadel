# Add PidgeyEmailMethod

Create `backend/src/pidgey/pidgey-email.method.ts` implementing `EmailMethod`, following the code in the issue's "Proposal" section (with the code-shape check):

- Imports: `import { PidgeyError, type PidgeyClient } from 'pidgey-client';` and `import type { EmailMethod, EmailMethodMessage, EmailMethodResult } from '../mail/mail.method.js';` (NodeNext `.js` specifier; respect `import/order`).
- Constants: `NOT_CONFIGURED = 'mail: pidgey method is not configured'`, `UNKNOWN_CODE = 'UNKNOWN'`, `CODE_SHAPE = /^[A-Z][A-Z0-9_]{0,63}$/`.
- `constructor(client: Pick<PidgeyClient, 'send'> | null)` stores the client; `null` is valid.
- `deliver(message)`:
  1. throws `NOT_CONFIGURED` when the client is `null`, before reading the message;
  2. builds a new literal `{ to, subject, text }` plus `html` only when `message.html !== undefined` (never `from`, never a spread);
  3. `await client.send(payload)` inside `try`; on any throw, `throw new Error(toFailureMessage(error))` — no `cause`, no rethrow of the original;
  4. returns `{}` (ignores the result, including `replayed`).
- `toFailureMessage(error: unknown)`: non-`PidgeyError` → `mail: pidgey send failed: UNKNOWN (possiblySent true)`; otherwise `mail: pidgey send failed: ${safeCode(error.code)} (${status}possiblySent ${Boolean(error.possiblySent)})` with `status = typeof error.statusCode === 'number' ? \`status ${error.statusCode}, \` : ''`. Reads only `code`, `statusCode`, `possiblySent`.
- `safeCode(code: unknown)`: returns `code` when it is a string matching `CODE_SHAPE`, else `UNKNOWN_CODE`.
- JSDoc on the class, constructor and `deliver` in the style of `NativeEmailMethod` (`@param`, `@returns`, `@throws`).
- No logger, no mutable state.

## Files to Change

- `backend/src/pidgey/pidgey-email.method.ts` — new file, the class and its two private helpers.
