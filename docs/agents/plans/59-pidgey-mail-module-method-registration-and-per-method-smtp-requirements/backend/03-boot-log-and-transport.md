# Boot log and createMailTransport export
Rewrite `createMailTransport(config, logger)` in `mail.module.ts` and export it (named export, for the spec only):

- `!config.enabled`: log `info('outbound email disabled', { context: 'MailModule' })`, return `null` (unchanged).
- enabled and `config.transport === null`: log `info('outbound email enabled', { context: 'MailModule', method: config.method })` (no `host`), return `null`.
- enabled with a transport: log `info('outbound email enabled', { context: 'MailModule', method: config.method, host: config.transport.host })`, return `nodemailer.createTransport(config.transport)`.

Never log the config object or credentials. Update its JSDoc and the `MAIL_TRANSPORT` token's JSDoc in `mail.tokens.ts` (`null` when disabled or when the configured method is not `native`).

New spec `backend/src/mail/tests/mail.module.spec.ts`, with a fake `LoggerService` (`{ info: jest.fn() }` cast) and real or mocked `nodemailer.createTransport` (`createTransport` does not connect, so a real call is fine. Assert a non-null object is returned.) Cover:
- disabled: "outbound email disabled", returns `null`;
- enabled `native`: "outbound email enabled" with `method: 'native'` and `host`, returns a transporter;
- enabled other method (fake config cast to `MailConfig`, `transport: null`): "outbound email enabled" with `method` and no `host` key, returns `null`;
- with an `auth` password in the config, no logged argument contains the password or the config object.

## Files to Change
- `backend/src/mail/mail.module.ts` — export and rewrite `createMailTransport`; JSDoc.
- `backend/src/mail/mail.tokens.ts` — `MAIL_TRANSPORT` JSDoc.
- `backend/src/mail/tests/mail.module.spec.ts` — new spec.
