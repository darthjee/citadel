# Widen the method names and export MAIL_CONFIG

Make `pidgey` an accepted method name and make the resolved mail config reachable from outside `mail/`.

1. `MAIL_METHOD_NAMES` becomes `['native', 'pidgey'] as const` (`native` stays first, so it remains the default). `MailMethodName` widens with it.
2. `MailModule`'s `exports` becomes `[MailService, MAIL_CONFIG]`. Nothing else in `mail/` changes, and `mail/` must not import `pidgey/`.
3. Update the docblocks that say `native` is the only known method name.

## Files to Change
- `backend/src/mail/mail.tokens.ts` — widen `MAIL_METHOD_NAMES`.
- `backend/src/mail/mail.module.ts` — add `MAIL_CONFIG` to `exports`; adjust the module docblock.
