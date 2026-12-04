# Documentation
Update `docs/agents/modules/mail.md`:

- **Send methods**: `registerMethod` (duplicate throws), the bootstrap check (every boot state), SMTP variables required only for `native`, `native` always registered (holding `null` when unconfigured), and "not configured" errors coming from the method's `deliver`. Replace "No other method is registered yet" with a note that `MAIL_METHOD_NAMES` is still `['native']` until the Pidgey wiring issue.
- **Configuration**: the enabled path requires the SMTP variables only for `native`.
- **Logging**: the boot line carries `method`, plus `host` only for `native`. Never the config object.
- **Testing**: the new `mail.method.spec.ts`, `mail.service.spec.ts` and `mail.config.spec.ts` cases, and the new `mail.module.spec.ts`.

## Files to Change
- `docs/agents/modules/mail.md` — sections above.
