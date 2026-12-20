# Testing

Part of [Auth — Organizations](../organizations.md).

- Unit: `tests/auth/organization/organization.service.spec.ts`,
  `tests/auth/organization/organization-name.dto.spec.ts`,
  `tests/auth/organization/organization-response.spec.ts`,
  `tests/auth/organization/organization-invalidation.spec.ts`,
  `tests/core/validation/string-validators.spec.ts`.
- E2e (in-memory repos, `tests/support/auth/doubles/in-memory-organization-repos.ts` with a fake
  transaction manager):
  `tests/auth/organization/organization.controller.{create,read,rename,not-found}.e2e-spec.ts` and
  `tests/auth/organization/owner-scoped.e2e-spec.ts` (the guard over the real service, using the
  test-only `WidgetsTestController`; `buildAuthTestApp({ ownerContextGuard: true })`).
- Migration: `tests/database/auth-create-organizations-migration.spec.ts` (fake query runner).
- MySQL (`yarn test:integration`):
  `tests/integration/auth/organization/organization.service.integration-spec.ts`
  proves what the in-memory repos cannot — the transaction and its rollback, the unique index and
  `ON DELETE RESTRICT`.
- Coverage: `OrganizationController` is in `KNOWN_CONTROLLERS`
  (`tests/support/core/discovery/route-discovery.ts`), so the cache-policy and cache-invalidation coverage
  specs check it. The owner-scoped coverage specs and the per-status failure-mode table are in
  [Owner context — Tests](../../../architecture/owner-context.md#tests).
- Frontend (Jasmine, `frontend/specs/`): `utils/routing/` (resolver order, malformed-id guard,
  `extractContextParams`, sections, hash query), `utils/context/`, `utils/permissions/`,
  `client/resources/OrganizationsClientSpec.js`, `client/events/PermissionEventsSpec.js`,
  `components/common/ownerContext/`, `components/resources/organizations/pages/` (controllers,
  helpers and `OrganizationPagesSpec.js` with the shared `specs/support/roleGatedPageExamples.js`),
  `components/common/header/contextSwitcher/`, `components/common/notFound/`,
  `components/common/PermissionDeniedSpec.js`, `utils/validation/fieldValidatorsSpec.js` and the
  page keys and remount in `components/helpers/AppHelperSpec.js`.

Rules the tests must keep encoding:

- **Code points, not UTF-16 units.** `'a'.repeat(255)` passes under both rules and proves nothing;
  include an astral-character case (255 emoji accepted, 256 rejected) on both backend and frontend.
- **Check order on rename:** an invalid body with an unknown `:orgId` answers `400`; a valid body
  with an unknown `:orgId` answers `404`, never `403`.
- **Uniformity:** the non-member, unknown, malformed and non-member-global-admin `404`s are
  byte-identical (apart from `timestamp`).
- **Exact response shape:** assert the five fields, so an accidental `members` (or any new column)
  fails immediately.
- **Zero organizations is the default fixture**; `POST /orgs.json` twice creates two
  organizations; the list is ordered by id.
