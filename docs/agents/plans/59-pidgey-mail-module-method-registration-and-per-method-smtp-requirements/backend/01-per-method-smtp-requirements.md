# Per-method SMTP requirements in buildMailConfig
In `buildMailConfig`, after resolving `enabled` and `method`:

- Disabled: unchanged (method validated, disabled placeholder returned).
- Enabled and `method` is a known name other than `native`: return `Object.freeze({ enabled: true, from: '', transport: null, method })`, with no SMTP variable read or validated.
- Enabled and `method` is `native`, or unknown: keep the existing path unchanged, so an unknown method on the enabled path is still fatal and still names `CITADEL_PLACEHOLDER_EMAIL_METHOD` alongside any missing SMTP variables.

Update the `MailConfig` and `buildMailConfig` JSDoc: `transport` is `null` when disabled **or** when the configured method is not `native`, and the SMTP variables are required only for `native`.

Tests in `mail.config.spec.ts`:
- `native` with email enabled still requires the SMTP variables (assert the existing error naming them);
- an unknown method name is fatal with email enabled, and with email disabled (keep or extend the existing cases so both paths are explicitly covered).

## Files to Change
- `backend/src/mail/mail.config.ts` — non-`native` enabled branch; JSDoc.
- `backend/src/mail/tests/mail.config.spec.ts` — `native`-still-requires-SMTP and unknown-method-on-both-paths cases.
