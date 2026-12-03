# Write README.md and register the spec
Create `docs/agents/specs/pidgey/README.md` with:

- **Overview and purpose**: Pidgey as a second `EmailMethod`, selected by `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`; `native` stays the default.
- **Scope**: in — the `pidgey/` module, the small `mail/` additions, the dependency, Jest config, `environment-variables.md`, `.env.dev.sample`, module docs. Out — caller-supplied idempotency keys, provider fallback, a Pidgey health check, `from` override, multiple recipients, template changes, live-Pidgey tests.
- **Product decision** and the target layout (`backend/src/pidgey/` with `pidgey.module.ts`, `pidgey.config.ts`, `pidgey-email.method.ts`, `tests/`).
- **Rejected alternatives**: the `email`/`smtp-email`/`pidgey` split; Pidgey as an SMTP relay behind `native`; hand-written `fetch` calls; a multi-provider token; `mail/` importing the provider.
- **Backward compatibility** section: `native` behaves exactly as before; rollback is an env change (`CITADEL_PLACEHOLDER_EMAIL_METHOD=native`, or email disabled); `MAIL_METHOD_NAMES` must not accept `pidgey` in a release that cannot register it.
- **Lifecycle**: boot disabled / enabled-native / enabled-pidgey, send, per-call override, failure.
- **File index** linking the other four files.
- **Mapping of planned work areas to files** (dependency + Jest → `tooling.md`; config resolver, method, failure mapping → `pidgey-module.md`; `registerMethod`, bootstrap check, `MAIL_METHOD_NAMES`, SMTP requirements → `mail-changes.md`; redaction, https, timeouts/retries → `security.md`; env docs → `pidgey-module.md`). State that #55 adds the implementation issue numbers.
- Reference and Required tests sections (Required tests here: the boot-state matrix — enabled × method, including disabled `pidgey` booting without `CITADEL_PLACEHOLDER_PIDGEY_*`).

Then add the feature to **Active specs** in `docs/agents/specs.md` (replace "None."), linking `specs/pidgey/README.md` and epic #53.

## Files to Change
- `docs/agents/specs/pidgey/README.md` — new.
- `docs/agents/specs.md` — Active specs entry.
