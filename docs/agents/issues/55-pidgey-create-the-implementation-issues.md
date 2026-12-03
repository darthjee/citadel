## Description
Second step of epic #53 (add Pidgey as a second email provider in the backend). Create the implementation issues from the spec in `docs/agents/specs/pidgey/`.

**Blocked until the "write the feature spec" issue is merged.**

## Expected Behavior
- Implementation issues are created and linked as sub-issues of #53, each pointing at the spec section it implements and understandable without opening the epic.
- Together they cover at least: the `pidgey-client` dependency and Jest configuration; the Pidgey config resolver; the `EmailMethod` implementation; registration (`registerMethod`, bootstrap check, `pidgey/` module wiring); per-method SMTP requirements; the `MAIL_METHOD_NAMES` widening; environment-variable documentation and `.env.dev.sample`.
- The order between them is stated. No release accepts `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey` without being able to register it.
- A change to a spec decision updates the spec in the same PR.
- The new issues are listed in the "docs fold and spec cleanup" issue as its blockers.

## Breakdown (decided)

Each issue is a sub-issue of #53, owned by `backend`, links the spec file it implements, lists that file's "Required tests", and states that a change to a spec decision updates the spec in the same PR. Each is understandable without opening the epic.

| Issue | Scope | Spec | Blocked by |
|---|---|---|---|
| A | `pidgey-client@0.1.0` (exact pin, installed through docker-compose) and the Jest `.js` transform plus `transformIgnorePatterns` exception | `tooling.md` | none |
| B | `mail/` additions: `MailService.registerMethod`, bootstrap check, per-method SMTP requirements (`transport: null`), the "not configured" error and the boot log. `MAIL_METHOD_NAMES` is **not** widened here | `mail-changes.md` | none |
| C1 | `pidgey/` config resolver (`buildPidgeyConfig`) and its spec | `pidgey-module.md`, `security.md` | A |
| C2 | `PidgeyEmailMethod` and the redacted failure mapping, with a fake client | `pidgey-module.md`, `security.md` | A |
| C3 | `PidgeyModule` wiring (`onModuleInit` registration, `AppModule` import) **and** widening `MAIL_METHOD_NAMES` to `['native', 'pidgey']`, plus the boot-state matrix in `app.module.spec.ts` | `README.md`, `mail-changes.md` | B, C1, C2 |
| E | Docs: `environment-variables.md`, `.env.dev.sample`, a `pidgey` module page | `pidgey-module.md` | C3 |

Decisions:
- **Name widening ships with the module (in C3).** This is how "no release accepts `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey` without being able to register it" is enforced. B, C1 and C2 can merge in any order after their blockers, and none of them accepts the `pidgey` name.
- **C is split** into config, method and wiring so each PR stays small and reviewable.
- **No `infra` issue**: the Node.js floor is already met (see `tooling.md`).
- **Docs (E) go to `backend`**, after C3 so the documented behavior exists.
- **Security review**: C1, C2 and C3 get the `security` agent's read-only review.
- **Bookkeeping**: creating the issues also fills in the "Mapping of planned work areas" table in `docs/agents/specs/pidgey/README.md` with their numbers. The issues are added as sub-issues of #53, and all of them are listed as blockers in #56.

## Out of Scope
Implementing any of them.

## Owner
`architect` creates the issues; all of them are implemented by `backend` (no `infra` issue is needed).
