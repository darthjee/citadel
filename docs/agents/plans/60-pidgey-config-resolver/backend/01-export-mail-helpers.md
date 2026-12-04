# Export the shared mail config helpers
Export `readTrimmed` and `throwIfInvalid` from `backend/src/mail/mail.config.ts` so `pidgey.config.ts` can reuse them. Their behaviour and signatures do not change. Keep their JSDoc and note in it that the Pidgey resolver also uses them. The existing `mail.config.spec.ts` must pass unchanged.

## Files to Change
- `backend/src/mail/mail.config.ts` — add `export` to `readTrimmed` and `throwIfInvalid`.
