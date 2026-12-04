# registerMethod and the bootstrap check in MailService
In `mail.service.ts`:

- `MailService implements OnApplicationBootstrap` (`@nestjs/common`).
- `registerMethod(name: MailMethodName, method: EmailMethod): void`: if `this.methods.has(name)` throw ``new Error(`mail: method already registered: ${name}`)``, otherwise `this.methods.set(name, method)`. Its JSDoc says it is meant to be called from another module's `onModuleInit`. No lock after bootstrap.
- `onApplicationBootstrap(): void`: if `!this.methods.has(this.config.method)` throw ``new Error(`mail: configured method is not registered: ${this.config.method}`)``. Runs regardless of `config.enabled`.
- No change to send-time resolution or ordering. "Not configured" comes from the method's own `deliver` (step 02) and flows through the existing `#send` failure path (logged as `mail send failed`, rethrown).

Tests in `mail.service.spec.ts` (fake names cast to `MailMethodName`):
- `registerMethod` adds a fake method that `sendEmail({ ..., method: 'fake' })` then delivers through;
- registering `native` (already present) throws `mail: method already registered: native`;
- `onApplicationBootstrap` throws for a config whose `method` is a fake unregistered name, and passes for `native` (both enabled and disabled configs);
- with email enabled and a fake configured method, an override to `native` backed by a real `NativeEmailMethod(null)` rejects with `mail: native method is not configured`;
- the same override with email disabled resolves `{ status: 'skipped', method: 'native' }`.

## Files to Change
- `backend/src/mail/mail.service.ts` — `registerMethod`, `onApplicationBootstrap`, `MailMethodName` import, JSDoc.
- `backend/src/mail/tests/mail.service.spec.ts` — new cases.
