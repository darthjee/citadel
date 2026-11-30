# Invalidation audit, fail-closed

Make `cache-invalidation.coverage.spec.ts` fail closed. Today it only checks owner-scoped writes.
Afterwards, **every** non-GET/HEAD route in the app must declare one of `InvalidatesOwner()`,
`InvalidatesPaths(build)` or `NoCacheInvalidation()`. A future membership endpoint on a plain
controller can then no longer ship without an invalidation.

The audit confirmed today's writes are correct:

- `POST /orgs.json` invalidates `/orgs.json`.
- `PATCH /orgs/:orgId.json` invalidates `/orgs.json` and `/orgs/:orgId.json`.
- The 8 `todo` writes invalidate the owner prefix through `@OwnerScopedController`.
- `auth/*`, `admin/*` and `authorization-requests/*` affect no cached read. An org response is only
  `{id, name, role, created_at, updated_at}`, and only `OrganizationService` writes memberships.

1. Add a class-level `@NoCacheInvalidation()` to `AuthController`, `AdminController` and
   `AuthorizationRequestController`, with a one-line comment: their writes change no cached
   `user-scoped` read.
2. Widen `undeclaredInvalidations()` in the coverage spec to every route whose method isn't in
   `READ_METHODS`, not only `ownerScoped` ones. Update the spec's header comment and error message.
   Add a fixture: a plain `@Controller` with a `@CachePolicy(CacheClass.UserScoped)` GET and an
   undeclared `POST`, which must be flagged. Keep the existing fixtures.
3. Add `organizationMembershipInvalidation(request: Request): string[]` to
   `backend/src/auth/organization-invalidation.ts`. It returns
   `[ORGANIZATIONS_LIST_PATH, '/orgs/<orgId>.json']`, using the same strict `parseOrgId` and
   list-only fallback as `organizationRenameInvalidation`. Never `/orgs`. JSDoc it as the builder
   every future membership or role write must use. Unit-test it in `organization-invalidation.spec.ts`
   (valid id, invalid id, no params).
4. Add a convention check to the coverage spec: every write route whose path starts with
   `orgs/:orgId/members` must declare `{ kind: 'paths' }` whose `build` is
   `organizationMembershipInvalidation`, compared by reference. Add a fixture that uses a different
   builder, proving the check fires. No real route matches today, so the real-routes assertion
   passes trivially; the fixture is what proves the check works.

## Files to Change

- `backend/src/auth/auth.controller.ts`: class-level `@NoCacheInvalidation()`.
- `backend/src/auth/admin.controller.ts`: class-level `@NoCacheInvalidation()`.
- `backend/src/auth/authorization-request.controller.ts`: class-level `@NoCacheInvalidation()`.
- `backend/src/core/tests/cache-invalidation.coverage.spec.ts`: covers every write; new fixtures;
  membership convention check.
- `backend/src/core/tests/route-discovery.ts`: only if `RouteEntry` lacks what the widened check
  needs (e.g. the invalidation's `build` reference).
- `backend/src/auth/organization-invalidation.ts`: add `organizationMembershipInvalidation`.
- `backend/src/auth/tests/organization-invalidation.spec.ts`: tests for the new builder.
