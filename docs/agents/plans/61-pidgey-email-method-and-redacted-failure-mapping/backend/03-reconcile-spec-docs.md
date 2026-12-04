# Reconcile the Pidgey spec docs

Spec decisions changed by this issue are updated in the same PR.

1. `docs/agents/specs/pidgey/mail-changes.md`, "Both methods always registered" (around line 25): replace the sentence attributing the generic `mail: <name> method is not configured` with:

   > With email enabled, a per-call `method` override to a registered method that has no client or transporter throws that method's own error, raised inside its `deliver`: `mail: pidgey method is not configured` or `mail: native method is not configured`. `MailService` itself only rejects a name that is not registered, with `mail: unknown method: <name>`.

   Also align the `mail.service.spec.ts` extension bullet (around line 62) so it names the method's own error instead of `mail: <name> method is not configured`.
2. `docs/agents/specs/pidgey/pidgey-module.md`, "Failure mapping": change the `<code>` bullet to "`<code>` is `PidgeyError.code` when it matches `^[A-Z][A-Z0-9_]{0,63}$`, or `UNKNOWN` for any other error or for a missing or malformed code."
3. `docs/agents/specs/pidgey/pidgey-module.md`, required tests of `pidgey-email.method.spec.ts`: add "a `null` client throws `mail: pidgey method is not configured` without sending" and "a missing or non-code-shaped `code` maps to `UNKNOWN`".

## Files to Change

- `docs/agents/specs/pidgey/mail-changes.md` — not-configured ownership wording.
- `docs/agents/specs/pidgey/pidgey-module.md` — failure-mapping code rule and required-tests list.
