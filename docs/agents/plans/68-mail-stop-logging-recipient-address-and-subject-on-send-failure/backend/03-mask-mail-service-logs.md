# Mask MailService log lines and add template correlation

Implements the **Proposal** and **D2** in `backend/src/mail/mail.service.ts`.

1. **`#send`.** Add an optional third parameter, `origin: SendOrigin = {}`, where `type SendOrigin = { template?: string }` is file-local and not exported. Compute, once at the top and after `from`:
   - `const to = maskRecipients(params.to);`
   - `const correlation = origin.template === undefined ? {} : { template: origin.template };`

   Both the `debug('email enabled; sending', …)` and the `error('mail send failed', …)` lines log `{ context, to, ...correlation, method }`, and the error line adds `reason`. Remove `subject` from both. Keep the order `from` → `debug` → `#assertSendable` → `#deliver` → `catch`/`error`/rethrow exactly as it is. `#assertSendable` and `#deliver` still receive the raw `params` and `from`.
2. **`sendEmailTemplate`.** Pass `{ template: params.template }` as the third argument to `#send`. The `sendEmail` call site stays unchanged.
3. **Disabled path.** `sendEmail` passes `{ to: maskRecipients(params.to) }` to `#resolveSendPlan`, so `subject` is dropped. `sendEmailTemplate` passes `{ to: maskRecipients(params.to), template: params.template }`. `#resolveSendPlan` and `#skip` keep their signatures.
4. Update any JSDoc on `sendEmail` or `sendEmailTemplate` that describes what is logged.

Update `backend/src/mail/tests/mail.service.spec.ts`:

- **Entry-point table.** Change `skipLogAttr` for `sendEmail` to `{}`; `sendEmailTemplate` keeps `{ template: 'welcome' }`. Add a field such as `sendLogAttr` (`{}` for `sendEmail`, `{ template: 'welcome' }` for `sendEmailTemplate`) for the enabled-path lines. The template entry and the skip entry can reuse one value if that reads better.
- **`logs a debug line confirming the enabled flag check passed before sending`.** Expect `to: 'u***@example.com'` plus `...sendLogAttr`, and add `not.toHaveProperty('subject')` on the debug attributes.
- **`skips the send, logs a debug line …`.** Expect `to: 'u***@example.com'` plus `...skipLogAttr`, with no `subject`. Also assert the raw address and `sentSubject` are absent from `JSON.stringify(attrs)`.
- **`propagates the rejection naming the rejected recipient`.** Change the mocked message to `mail: recipient rejected: u***@example.com` and assert pass-through of that masked text.
- **New, inside `describe.each(entryPoints)` → `when delivery fails`:**
  - the `mail send failed` attributes have `to: 'u***@example.com'`, `...sendLogAttr`, `method: 'native'` and no `subject` key;
  - `JSON.stringify(attrs)` contains neither `user@example.com` nor `sentSubject`;
  - the original error is rethrown by identity (`rejects.toBe(error)`).
- **New, `sendEmail`:**
  - a multi-recipient `to` of `'a@x.com, b@y.com'` logs `to: 'a***@x.com, b***@y.com'` on the debug line and on the failure line;
  - a blank `to` (`''` and `'   '`) still rejects with `mail: 'to' is required`, and the preceding `email enabled; sending` debug line carries `to: '***'`.
- **Keep passing unchanged:** the newline header-injection tests, the body-leak tests, the non-Error `reason` stringification, and the template rendering tests.

## Files to Change
- `backend/src/mail/mail.service.ts` — masked `to` and `template` correlation in `#send`; new optional `origin` parameter; masked, subject-free attributes passed to `#resolveSendPlan`.
- `backend/src/mail/tests/mail.service.spec.ts` — update the three conflicting tests; add the leak, multi-recipient, blank-`to` and disabled-path assertions.
