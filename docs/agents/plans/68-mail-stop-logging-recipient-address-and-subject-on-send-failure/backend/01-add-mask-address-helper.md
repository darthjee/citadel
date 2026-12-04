# Add the masking helper

Create `backend/src/mail/mask-address.ts`, a pure module with no imports, exporting:

```ts
/** Masks one address, keeping the first character of the local part and the whole domain. */
export function maskAddress(address: string): string;

/** Masks a comma-separated recipient list, preserving count and order. */
export function maskRecipients(to: string): string;
```

Rules (see the issue's **Semantics** and **Edge cases (pinned)**):

1. `maskAddress`:
   - Trim the input.
   - If it contains `<...>`, take the text inside the last pair of angle brackets; the display name is dropped.
   - Split at the **last** `@`. If there is no `@`, or the local part or the domain is empty, return `***`.
   - Otherwise return `[...local][0] + '***@' + domain`. Taking the first character by code point means a surrogate pair is never split.
   - Never throw and never return the raw value. Coerce non-string input with `String(...)` defensively.
2. `maskRecipients`: `to.split(',').map((part) => maskAddress(part.trim())).join(', ')`. An empty or blank input yields `***`, and an empty part between commas yields `***`, so the count of entries matches the count of parts.

Keep the mask literal (`***`) as a module constant. Add JSDoc in the style of the other `mail/` files.

Add `backend/src/mail/tests/mask-address.spec.ts` with the cases listed under **New: `mask-address.spec.ts`** in the issue:

- the basic case, a one-character local part, a dotted domain, a display name;
- each malformed input (`user`, `@example.com`, `user@`, `''`) returns `***` and does not throw;
- multiple recipients, a doubled comma, surrounding whitespace, an empty list;
- `émile@x.com` → `é***@x.com`;
- `"Doe, Jane" <jane@x.com>` → `***, j***@x.com`.

Use plain functions, with no fakes and no `TestingModule`.

## Files to Change
- `backend/src/mail/mask-address.ts` — new pure helper module.
- `backend/src/mail/tests/mask-address.spec.ts` — new unit spec covering every pinned edge case.
