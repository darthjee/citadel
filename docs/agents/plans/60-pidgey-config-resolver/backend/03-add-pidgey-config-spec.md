# Add the resolver specs
Create `backend/src/pidgey/tests/pidgey.config.spec.ts`, using the same `fakeConfigService` (`jest.fn`) pattern as `mail.config.spec.ts` and a fake `MailConfig` built inline.

Cases:
- returns `null` when disabled, and when enabled with `method: 'native'`; `configService.get` is never called with a `CITADEL_PLACEHOLDER_PIDGEY_*` key (assert on the mock's calls);
- a valid config returns the expected frozen object (`Object.isFrozen`);
- defaults: `timeoutMs` is `10000` and `maxRetries` is `1` when unset or blank;
- base URL and token both missing: one error naming both;
- base URL rejected: `http://pidgey.example.com`, `http://localhost`, `not a url`, `https://user:pass@pidgey.example.com`, `https://pidgey.example.com?x=1`, `https://pidgey.example.com#f`;
- base URL accepted: a path prefix (`https://pidgey.example.com/mail/`) and an uppercase `HTTPS://` scheme;
- token rejected when blank or whitespace only;
- timeout rejected: `0`, `-1`, `1.5`, `10.0`, `1e4`, `0x10`, `abc`;
- retries rejected: `6`, `-1`, `1.5`, `1e0`; `0` and `5` accepted;
- several invalid variables are reported in a single error;
- error messages contain variable names but never the values. With a sentinel token set and an invalid timeout, the message does not contain the token, and it does not contain the bad base URL either.

## Files to Change
- `backend/src/pidgey/tests/pidgey.config.spec.ts` — new spec.
