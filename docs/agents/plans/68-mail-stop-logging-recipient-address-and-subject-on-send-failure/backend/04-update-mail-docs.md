# Update the mail module documentation

The **Logging** section of `docs/agents/modules/mail.md` currently documents the leak as intended behaviour. Rewrite its per-call bullets to state:

- The recipient is always logged masked (`u***@example.com`: first character of the local part, `***`, the domain verbatim; display names are dropped; malformed values become `***`). This applies to every recipient in a comma-separated list, in order.
- The subject is never logged. Template sends (`sendEmailTemplate`) log `template: '<name>'` instead; direct sends (`sendEmail`) log neither.
- These rules apply to the pre-send `debug` (`email enabled; sending`), the failure `error` (`mail send failed`, which also carries `method` and `reason`) and the disabled-path `debug` (`email disabled; skipping send`).
- Message `body`/`html` and credentials are never logged (keep the existing statement).

Update the **`native`** bullet under **Send methods**: the error becomes `mail: recipient rejected: <masked addrs>`, naming the rejected recipients only in masked form, so `reason` never carries a raw address on any shipped method. Mention that the masking helper is `mail/mask-address.ts`, so future log sites reuse it.

Leave `docs/agents/specs/pidgey/security.md` as it is.

## Files to Change
- `docs/agents/modules/mail.md` — rewrite the Logging bullets; update the `native` rejection-message description.
