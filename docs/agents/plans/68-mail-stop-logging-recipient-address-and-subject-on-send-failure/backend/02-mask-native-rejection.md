# Mask the native recipient-rejected message

Implements **D1**. In `NativeEmailMethod.deliver` (`backend/src/mail/mail.method.ts`), build the rejection message from masked entries:

```ts
if (info.rejected?.length && !info.accepted?.length) {
  throw new Error(`mail: recipient rejected: ${info.rejected.map((r) => maskAddress(String(r))).join(', ')}`);
}
```

Import `maskAddress` from `./mask-address.js`. The ESM `.js` suffix matches the other relative imports in `mail/`. The throw condition, the error type and the `mail: recipient rejected: ` prefix are unchanged. Update the JSDoc `@throws` wording on `deliver` (and the class comment, if it mentions `<addrs>`) to say the addresses are masked.

Update `backend/src/mail/tests/mail.method.spec.ts`:

- `rejects with an error naming the rejected recipient` → expect the message `mail: recipient rejected: u***@example.com`, and assert the raw `user@example.com` is not in the message. Rename the test to something like "rejects with an error naming the rejected recipient in masked form".
- New: `rejected: ['a@x.com', 'b@y.com']` with `accepted: []` → `mail: recipient rejected: a***@x.com, b***@y.com`.

## Files to Change
- `backend/src/mail/mail.method.ts` — mask `info.rejected` entries in the thrown message; update its JSDoc.
- `backend/src/mail/tests/mail.method.spec.ts` — update the rejection expectation; add the multi-recipient case.
