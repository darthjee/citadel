# Update doc references

Edit `docs/agents/modules/auth/testing.md`:

- Exact paths of moved specs → new area paths:
  - `tests/auth/session.service.spec.ts` → `tests/auth/session/session.service.spec.ts`
  - `tests/auth/session-status.service.spec.ts` → `tests/auth/session/session-status.service.spec.ts`
  - `tests/auth/user-approval.config.spec.ts` → `tests/auth/account/user-approval.config.spec.ts`
  - `tests/auth/auth.controller.session-gate.e2e-spec.ts` → `tests/auth/session/auth.controller.session-gate.e2e-spec.ts`
  - `tests/auth/auth.controller.user-status.e2e-spec.ts` → `tests/auth/account/auth.controller.user-status.e2e-spec.ts`
  - plus any other exact path of a moved spec found further down the file.
- Family glob spanning areas: `tests/auth/auth.service.*.spec.ts` →
  `tests/auth/**/auth.service.*.spec.ts`.
- Outdated reference: `tests/auth/auth.controller.e2e-spec.ts` (file no longer exists) →
  `tests/auth/**/auth.controller.*.e2e-spec.ts`.
- Leave references to specs that are not moved here unchanged (`admin.*`,
  `tests/auth/admin.controller.review.e2e-spec.ts`, `organization.*`, recovery specs), and do not
  touch `docs/agents/modules/auth/organizations/testing.md` or
  `docs/agents/architecture/owner-context.md`.

Then grep the repository (excluding `docs/agents/issues/` and `docs/agents/plans/`) for each
old path `tests/auth/<moved file>` and confirm none remain.

## Files to Change

- `docs/agents/modules/auth/testing.md` — rewrite moved-spec paths and globs
