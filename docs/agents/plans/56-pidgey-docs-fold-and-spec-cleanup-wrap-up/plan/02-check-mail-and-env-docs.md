# Check mail.md and environment-variables.md against the code
Compare the Pidgey-related parts of the permanent docs with the code and with `specs/pidgey/mail-changes.md` and `pidgey-module.md`. Fill any gap.

- `docs/agents/modules/mail.md`: `registerMethod`, the bootstrap check, `MAIL_METHOD_NAMES`, per-method SMTP requirements, the "not configured" errors and the `null` transporter are already covered. Known gap: the **boot log**. The "outbound email enabled" line includes the method, adds the SMTP host only for `native`, and never includes the config object. Check this in `backend/src/mail/` and document it if it's true.
- `docs/agents/environment-variables.md`: check the four `CITADEL_PLACEHOLDER_PIDGEY_*` rows and the `EMAIL_METHOD`/`EMAIL_FROM` rows against `backend/src/pidgey/pidgey.config.ts` and `backend/src/mail/mail.config.ts`: defaults, ranges, strict-digit integer parsing, the base URL rules, and errors that name variables but never values.
- A doc that disagrees with the code: fix the doc. Code that seems to disagree with the spec's intent: open a new GitHub issue that references #56, and leave the code unchanged.

## Files to Change
- `docs/agents/modules/mail.md` — add the boot-log behaviour, plus any other gap found
- `docs/agents/environment-variables.md` — only if the check finds a mismatch
