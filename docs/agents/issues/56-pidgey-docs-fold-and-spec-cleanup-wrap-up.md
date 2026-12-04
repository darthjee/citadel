# Issue: Pidgey: docs fold and spec cleanup (wrap-up)

## Description
Last step of epic #53 (add Pidgey as a second email provider in the backend). Fold the lasting content of the feature spec `docs/agents/specs/pidgey/` into the permanent docs, then delete the spec, following the lifecycle in `docs/agents/specs.md`.

All implementation issues (#58, #59, #60, #61, #62, #63) are merged. #63 already wrote `docs/agents/modules/pidgey.md`, the `CITADEL_PLACEHOLDER_PIDGEY_*` rows in `docs/agents/environment-variables.md`, `.env.dev.sample`, and the `pidgey` entry under **Send methods** in `docs/agents/modules/mail.md`. What remains is the spec content those docs do not hold yet, plus the cleanup.

## Expected Behavior

### Where each part of the spec goes

| Spec content | Destination | Action |
|---|---|---|
| `README.md`: product decision (an additional `EmailMethod`, not a replacement; `pidgey/` registers itself and `mail/` never imports it) | `modules/pidgey.md`, new **Design** section | Add |
| `README.md`: rejected alternatives (mail module split, SMTP relay behind `native`, hand-written `fetch`, a multi-provider token, `mail/` importing the provider) | `modules/pidgey.md`, **Design** section | Add, one line each |
| `README.md`: backward compatibility and rollback (set `CITADEL_PLACEHOLDER_EMAIL_METHOD=native`; the method name and the module ship together) | `modules/pidgey.md` | Add |
| `README.md`: boot-state lifecycle (disabled / enabled+`native` / enabled+`pidgey`, per-call override) | `modules/pidgey.md`, **Boot states** section | Add, a short matrix |
| `mail-changes.md` (`registerMethod`, bootstrap check, `MAIL_METHOD_NAMES`, per-method SMTP requirements, "not configured" errors, boot log) | `modules/mail.md` | Check only: it is already covered. Fill any gap found. |
| `mail-changes.md`: `PidgeyModule.onModuleInit` catches a duplicate registration, logs `pidgey method registration failed` and lets boot continue | `modules/pidgey.md` | Add |
| `pidgey-module.md` (config resolver, variables, `EmailMethod`, failure mapping) | `modules/pidgey.md` and `environment-variables.md` | Check only: already covered by #63 |
| `security.md`: https only; `allowInsecureHttp` and `retryAmbiguous` never set; automatic idempotency key only; `possiblySent: true` reported as a failure, so a user retry may send the email twice; the timeout applies to each attempt, with a worst case of about 20.5 s on the defaults while the admin recovery email is sent synchronously; `PidgeyError.body` is never read | `modules/pidgey.md`, new **Security** section | Add whatever **Failures** does not already say |
| `tooling.md`: `pidgey-client` pinned to exactly `0.1.0` and imported only under `backend/src/pidgey/`; the package is ESM-only, so `backend/jest.config.mjs` transforms it (`.js` transform plus a `transformIgnorePatterns` exception); Node.js 22.12 or later | `modules/pidgey.md`, new **Dependency** section | Add. Point at `jest.config.mjs` instead of copying it. |
| `tooling.md`: per-image Node.js version table | — | Drop: it was a one-time check |
| Every **Required tests** section | — | Drop: the specs under `backend/src/pidgey/tests/` and `backend/src/mail/tests/` are now the source of truth |
| References to the missing `pidgey-api` guide | — | Drop |

### Other doc changes
- `docs/agents/architecture/modular-pattern.md`:
  - add the Pidgey module to the **Always-on** examples in the module classification table;
  - document the pattern it introduced in a short paragraph: an always-on provider module registers itself into a core service (`MailService.registerMethod` in `onModuleInit`), and the core service never imports the provider. Link to `modules/pidgey.md`.
- `docs/agents/external.md`: the Pidgey client guide entry no longer says "Not used by Citadel Placeholder yet". It says the backend's `pidgey` email method uses it, and links to `modules/pidgey.md`.
- `docs/agents/specs.md`:
  - **Active specs** reads "none";
  - **Completed specs** gains a Pidgey row in the existing shape: "Pidgey email provider (…); specs were `specs/pidgey/`, removed by #56", folded into `modules/pidgey.md`, `modules/mail.md`, `environment-variables.md` and `architecture/modular-pattern.md`, epic #53.
- `docs/agents/specs/pidgey/` is deleted. Afterwards, `grep -rn "specs/pidgey" docs` matches only the Completed-specs row.

### Checking the docs against the code
The code is the source of truth. While folding, the architect checks each claim in `modules/pidgey.md`, the Pidgey parts of `modules/mail.md`, and the `PIDGEY_*` rows of `environment-variables.md` against `backend/src/pidgey/`, `backend/src/mail/`, `backend/jest.config.mjs` and `backend/package.json`:
- a doc that disagrees with the code is fixed in this issue;
- code that seems to disagree with the spec's intent is **not** changed here. It is reported as a new GitHub issue.

## Out of Scope
- Code changes, including any fix found by the check above (each gets its own issue).
- Closing epic #53.
- Updating old GitHub issues or PRs whose links point into `specs/pidgey/`. They are history; the Completed-specs row says where the content went.
- A pointer from `architecture/security.md`: the Pidgey security rules stay in `modules/pidgey.md`, which `mail.md` and `environment-variables.md` already link to.

## Verification
Docs only, so no specs are added. Before the PR:
- every relative markdown link in the touched files resolves to an existing file;
- `grep -rn "specs/pidgey" docs` matches only the Completed-specs row;
- `grep -rn "Not used by Citadel Placeholder yet" docs/agents/external.md` matches nothing for Pidgey;
- no doc example contains a real-looking token or a non-`https` Pidgey base URL.

## Owner
`architect`
