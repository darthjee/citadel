# Split the spec into five files
Delete `backend/src/mail/tests/mail.service.spec.ts` and create five specs in `backend/src/mail/tests/`. Each one:

- wraps its content in `describe('MailService', () => { … })`, so full test names stay identical;
- declares its own `afterEach(() => { jest.restoreAllMocks(); })` inside that wrapper;
- imports fixtures and `buildMailService` from `./support/mail-service.js`.

Where a block used the shared `deliver`/`logger` lets plus `makeService`, either keep `let` bindings assigned from `buildMailService(...)` in a `beforeEach`/inside each test, or destructure inside the test. Pick whatever keeps every assertion verbatim. Watch for tests that configure `deliver` (e.g. `mockResolvedValue`) **before** building the service: they must configure the `deliver` returned by the same `buildMailService` call that produced the service. Pass a custom `methods` where the original passed `methodsArg` (e.g. `unconfiguredMethods`).

Files:
- `mail.service.entry-points.spec.ts`: the whole `describe.each(entryPoints)('$name', …)` matrix, unchanged in structure.
- `mail.service.send-email.spec.ts`: the `sendEmail` block, then `overriding to a registered but unconfigured method` as a **sibling** `describe` directly under `MailService`, not nested inside `sendEmail`, so its full name doesn't change.
- `mail.service.send-email-template.spec.ts`: the `sendEmailTemplate` block.
- `mail.service.register-method.spec.ts`: the `registerMethod` block.
- `mail.service.on-application-bootstrap.spec.ts`: the `onApplicationBootstrap` block.

Each resulting spec must be under 12 KB.

## Files to Change
- `backend/src/mail/tests/mail.service.spec.ts`: deleted.
- `backend/src/mail/tests/mail.service.entry-points.spec.ts`: new.
- `backend/src/mail/tests/mail.service.send-email.spec.ts`: new.
- `backend/src/mail/tests/mail.service.send-email-template.spec.ts`: new.
- `backend/src/mail/tests/mail.service.register-method.spec.ts`: new.
- `backend/src/mail/tests/mail.service.on-application-bootstrap.spec.ts`: new.
