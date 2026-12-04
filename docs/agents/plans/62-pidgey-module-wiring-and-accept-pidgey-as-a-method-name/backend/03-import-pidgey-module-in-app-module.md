# Import PidgeyModule in AppModule

Add `PidgeyModule` to `AppModule`'s `imports` immediately after `MailModule`, so the dependency reads in order, and add the import statement. Update the `AppModule` docblock if it lists the always-on modules.

## Files to Change
- `backend/src/app.module.ts` — import and register `PidgeyModule` right after `MailModule`.
