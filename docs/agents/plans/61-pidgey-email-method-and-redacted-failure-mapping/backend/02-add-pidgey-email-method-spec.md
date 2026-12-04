# Add the unit spec

Create `backend/src/pidgey/tests/pidgey-email.method.spec.ts`: plain Jest unit spec (no `Test.createTestingModule`), fake client `{ send: jest.fn() }` typed as `Pick<PidgeyClient, 'send'>`, real `PidgeyError` instances built with the documented constructor. No network.

Cases (from the issue's "Testing" section):

- forwards `to`, `subject`, `text`, `html` in one `send` call; payload keys are exactly those (no `from`);
- omits `html` when `undefined`; passes `html: ''` through;
- resolves `{}` (no `messageId` key) for a normal result and for `{ replayed: true, ... }`;
- `PidgeyError` with `statusCode: 409, code: 'NO_SMTP_CONNECTION', possiblySent: false` → `mail: pidgey send failed: NO_SMTP_CONNECTION (status 409, possiblySent false)`;
- `PidgeyError` without `statusCode`, `code: 'NETWORK_ERROR', possiblySent: true` → `mail: pidgey send failed: NETWORK_ERROR (possiblySent true)`;
- `possiblySent` false vs true produce distinct messages;
- `PidgeyError` with no `code` → `UNKNOWN`, never `undefined`;
- `PidgeyError` with free-text code (`'user@example.com rejected'`) or a 65-char code → `UNKNOWN`, status and `possiblySent` kept; a new well-shaped code (`SOME_FUTURE_CODE`) echoed verbatim;
- non-`PidgeyError` (`TypeError`, thrown string, thrown `null`) → `mail: pidgey send failed: UNKNOWN (possiblySent true)`;
- synchronous throw from `send` maps the same as a rejection;
- redaction: a `PidgeyError` whose `message`, `details`, `body`, `smtp` carry a token marker and the recipient address, and an error with a `cause`, produce a message containing none of the markers; the thrown error has no `cause` (`'cause' in err` is false);
- `null` client throws `mail: pidgey method is not configured`, also for an invalid message, and no send is attempted;
- `text: ''` with no `html` still reaches `send` (no local validation).

Run with `docker-compose run --rm citadel_placeholder_tests yarn test src/pidgey` and `yarn lint`.

## Files to Change

- `backend/src/pidgey/tests/pidgey-email.method.spec.ts` — new spec file.
