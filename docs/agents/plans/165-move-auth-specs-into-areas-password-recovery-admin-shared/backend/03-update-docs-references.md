# Update docs references

In `docs/agents/modules/auth/testing.md`, point the `admin` references at the new folder:

- line 9: `tests/auth/admin.controller.review.e2e-spec.ts` → `tests/auth/admin/admin.controller.review.e2e-spec.ts`
- line 21: `tests/auth/admin.service.*.spec.ts` → `tests/auth/admin/admin.service.*.spec.ts`
- line 29: `tests/auth/admin.controller.e2e-spec.ts` → `tests/auth/admin/admin.controller.e2e-spec.ts`

The `tests/auth/**/auth.service.*` / `auth.controller.*` globs already match the password-recovery files; leave them. Then grep the repo (excluding `node_modules`, `docs/agents/issues/`, `docs/agents/plans/`) for each old flat path and confirm none remain.

## Files to Change
- `docs/agents/modules/auth/testing.md` — three path references
