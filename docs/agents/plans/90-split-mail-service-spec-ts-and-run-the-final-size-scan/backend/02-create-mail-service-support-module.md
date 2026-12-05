# Create the mail-service support module
Create `backend/src/mail/tests/support/mail-service.ts`. Move into it, unchanged and exported: `enabledConfig`, `disabledConfig`, `validParams`, `templates`, `templateParams`, the `EntryPoint` type and `entryPoints`.

Add `buildMailService(config, methods?, templates?)`. Each call creates fresh `deliver` (`jest.fn()`), `methods` (`{ native: { deliver } }`) and `logger` (`debug`/`info`/`warn`/`error` as `jest.fn()`) mocks. It returns `{ service, deliver, methods, logger }`. The `methods` argument overrides the default `methods`, as `makeService`'s `methodsArg` did, and `templates` defaults to the shared `templates`. The service is built as `new MailService(config, methods as never, templates as never, logger as never)`, exactly as today.

The module registers no `beforeEach`/`afterEach`. Imports use `.js` extensions (`../../mail.config.js`, `../../mail.service.js`). `testRegex` ignores it because it is not a `*.spec.ts`.

## Files to Change
- `backend/src/mail/tests/support/mail-service.ts`: new support module (fixtures plus `buildMailService`).
