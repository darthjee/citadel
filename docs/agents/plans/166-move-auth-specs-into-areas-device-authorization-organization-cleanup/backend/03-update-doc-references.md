# Update doc references

Point the docs at the new paths:

- `docs/agents/modules/auth/organizations/testing.md`: in the Unit and E2e bullets, use `tests/auth/organization/organization.service.spec.ts`, and prefix the other organization specs (`organization-name.dto.spec.ts`, `organization-response.spec.ts`, `organization-invalidation.spec.ts`, `organization.controller.{create,read,rename,not-found}.e2e-spec.ts`, `owner-scoped.e2e-spec.ts`) so that they clearly live in `tests/auth/organization/`. Leave `tests/core/string-validators.spec.ts` and the migration spec unchanged.
- `docs/agents/architecture/owner-context.md`: change `tests/auth/owner-scoped.e2e-spec.ts` to `tests/auth/organization/owner-scoped.e2e-spec.ts`.

Do not change `docs/agents/modules/auth/testing.md`.

## Files to Change

- `docs/agents/modules/auth/organizations/testing.md`: the organization spec paths.
- `docs/agents/architecture/owner-context.md`: the owner-scoped e2e spec path.
