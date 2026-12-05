# Add the admin-with-target helper

Add an exported async helper, for example `adminWithTarget(ctx: TestAppContext): Promise<{ adminCookie: string; targetUserId: number }>`, to `backend/src/auth/tests/support/admin-review.ts`. It must:

1. `registerUser(ctx.app, { username: 'darthjee', email: 'darthjee@example.com' })` first, and read `targetUserId` from the `darthjee` row (for example `ctx.userRepo.rows.find((row) => row.username === 'darthjee')!.id as number`, which is equivalent to today's `rows[0]` and less brittle).
2. Then call the existing `adminCookie(ctx)` to register, promote and log in `obi-wan`.
3. Return `{ adminCookie, targetUserId }`.

Document it with TSDoc in the module's existing style (`@param`/`@returns`, "read at call time"). Note the registration order and why it matters: the search assertions expect `darthjee` before `obi-wan`. Do not register any `beforeEach`/`afterEach` at import time. `registerUser` is already imported from `./auth-requests.js`.

## Files to Change
- `backend/src/auth/tests/support/admin-review.ts`: add the `adminWithTarget` helper (name may be adjusted, but keep it descriptive).
