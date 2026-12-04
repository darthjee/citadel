# NativeEmailMethod tolerates a null transporter
Change `NativeEmailMethod`'s constructor to accept `MailTransporter | null` and store it as such. At the top of `deliver`, when the transporter is `null`, throw `new Error('mail: native method is not configured')` before touching it. Otherwise behaviour is unchanged (accepted/rejected handling, `messageId`).

Drop the `transport as MailTransporter` cast in `createMailMethods` (`mail.module.ts`) now that `null` is a legal argument, and update its JSDoc: `native` is always registered, holding `null` when email is disabled or the configured method is not `native`.

Update `NativeEmailMethod`'s JSDoc ("only ever constructed with a non-null transporter" is no longer true).

Test in `mail.method.spec.ts`: built with `null`, `deliver` rejects with `mail: native method is not configured`.

## Files to Change
- `backend/src/mail/mail.method.ts` — nullable transporter, "not configured" throw, JSDoc.
- `backend/src/mail/mail.module.ts` — `createMailMethods` drops the cast; JSDoc.
- `backend/src/mail/tests/mail.method.spec.ts` — null-transporter case.
