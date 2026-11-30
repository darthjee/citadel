# Organizations - Code Sample - Backend

Part 1 of 3. Index: [Code Sample](./code-sample.md).
Next: [Migrations](./code-sample-migrations.md).

**67 files plus 2 directories.** Every path below was read from the repository tree on branch
`main`.

**Status after #26:** 22 of these rows are no longer under `code_sample/`, so **45 files plus 2
directories remain**. Rows marked "ported in #26" were moved to the real path shown; rows marked
"already in citadel, no port" were identical to citadel's file (or differed only by the `WARD_*` vs
`CITADEL_PLACEHOLDER_*` env prefix, or by `bank`-only error codes) and were deleted. Their links now
point at citadel's own file.

**Status after #27:** the owner-context mechanism (roles, owner context, guard, decorators, membership
port, cache invalidation) and its core specs and test support were ported to `backend/src/core/`
(rows marked "ported in #27") and their copies deleted, so **25 files plus 1 directory remain**.
The only core files left under `code_sample/` are `cache-class.ts` and `cache-policy.interceptor.ts`,
which belong to #33 (the `X-Cache-Allow` model). Rows marked "new in #27" are citadel additions with
no counterpart in the original.

**Status after #28:** the organizations backend (entities, service, controller, response, DTO,
invalidation, `AuthModule` reconciliation) and every organization spec and test support file were
ported to `backend/src/auth/` (rows marked "ported in #28"), so **4 files remain**: `cache-class.ts`
and `cache-policy.interceptor.ts` (#33) and the two `bank` reference files (#31). `user.entity.ts`
and `repo-mock.test-support.ts` were reconciled with citadel's own files (only ward's unrelated
`locale` column differed, which is not ported) and deleted. The fail-closed
`no-organization-membership-lookup.ts` (#27) was deleted: `AuthModule` now binds the port to
`OrganizationService`.

**Status after #31:** the two `bank` reference files were ported, adapted to the live `todo` example
module, as `backend/src/todo/tests/org-roles.e2e-spec.ts` and
`backend/src/todo/tests/support/owner-matrix.ts` (rows marked "ported in #31"), and their copies
deleted, so **2 files remain**: `cache-class.ts` and `cache-policy.interceptor.ts` (#33).

## What this part covers

| Group | Files | Still in `code_sample/` after #26 | After #27 | After #28 | After #31 |
|---|---|---|---|---|---|
| Entities | 3 | 3 | 3 | 0 | 0 |
| Service, controller, response, DTO, module | 6 | 6 | 6 | 0 | 0 |
| Core - access control | 27 | 13 | 2 | 2 | 2 |
| Tests - organizations | 12 + 1 directory | 12 + 1 directory | 12 + 1 directory | 0 | 0 |
| Tests - core | 17 + 1 directory | 9 + 1 directory | 0 | 0 | 0 |
| Bank reference for role enforcement | 2 | 2 | 2 | 2 | 0 |

Copy in the order below. The entities come first because the service imports them; the core layer
comes before the tests because the tests import it.

## 1. Entities

| File | Role |
|---|---|
| [backend/src/auth/entities/organization.entity.ts](../../../../backend/src/auth/entities/organization.entity.ts) | `Organization` - table `auth_organizations` - **ported in #28** to `backend/src/auth/entities/organization.entity.ts` |
| [backend/src/auth/entities/organization-membership.entity.ts](../../../../backend/src/auth/entities/organization-membership.entity.ts) | `OrganizationMembership` - table `auth_organization_memberships`, carries `role` - **ported in #28** to `backend/src/auth/entities/organization-membership.entity.ts` |
| [backend/src/auth/entities/user.entity.ts](../../../../backend/src/auth/entities/user.entity.ts) | `User` - the source of `isAdmin`; referenced by the membership foreign key - **already in citadel, no port** (only ward's unrelated `locale` column differed) |

Two entities and no third one: there is no `OrganizationOwner`, `OrganizationInvite` or
`OrganizationSettings`. `user.entity.ts` is listed because the membership references it - without
it the foreign key and the `isAdmin` flag have no source.

## 2. Service, controller, response, DTO, module

| File | Role |
|---|---|
| [backend/src/auth/organization.service.ts](../../../../backend/src/auth/organization.service.ts) | `OrganizationService` - the **single writer of memberships**; implements the membership-lookup port; holds the rename role check - **ported in #28** |
| [backend/src/auth/organization.controller.ts](../../../../backend/src/auth/organization.controller.ts) | `OrganizationController` - the four routes, no path prefix - **ported in #28** |
| [backend/src/auth/organization-response.ts](../../../../backend/src/auth/organization-response.ts) | The serializer producing `{ id, name, role, created_at, updated_at }` - **ported in #28** |
| [backend/src/auth/organization-invalidation.ts](../../../../backend/src/auth/organization-invalidation.ts) | Cache invalidation for the organization routes - **ported in #28** |
| [backend/src/auth/dto/organization-name.dto.ts](../../../../backend/src/auth/dto/organization-name.dto.ts) | `OrganizationNameDto` - `name` only, trimmed, 255 code points, no `Cc` - **ported in #28** (with a new `backend/src/core/string-validators.ts` for `trimString`/`MaxCodePoints`, absent from the sample) |
| [backend/src/auth/auth.module.ts](../../../../backend/src/auth/auth.module.ts) | `AuthModule` - registers `OrganizationService` and binds `ORGANIZATION_MEMBERSHIP_LOOKUP` to it with **`useExisting`** - **reconciled in #28** with citadel's module |

`auth.module.ts` is the file that decides there is **one** service instance, not two. With
`useFactory` or a second provider entry, the controller and the guard would talk to different
objects. It also contains the rest of the auth module - keep the existing registrations.

## 3. Core - roles and errors

Base: `backend/src/core/`.

| File | Role |
|---|---|
| [org-role.ts](../../../../backend/src/core/org-role.ts) | The three roles, `hasMinRole()`, `orgRoleForbidden()` - **ported in #27** to `backend/src/core/org-role.ts` |
| [error-codes.ts](../../../../backend/src/core/error-codes.ts) | The `FORBIDDEN` / `NOT_FOUND` / `UNAUTHORIZED` constants used by the error bodies - **already in citadel, no port** (only `bank` codes differed) |

## 4. Core - owner context

| File | Role |
|---|---|
| [owner-context.ts](../../../../backend/src/core/owner-context.ts) | `ownerWhere()`, `ownerSqlWhere()`, and the `OwnerContext` / `OwnerScope` types - **ported in #27** to `backend/src/core/owner-context.ts` |
| [owner-context.guard.ts](../../../../backend/src/core/owner-context.guard.ts) | `OwnerContextGuard` - global `APP_GUARD`, resolves the owner and enforces the minimum role - **ported in #27** to `backend/src/core/owner-context.guard.ts` |
| [owner-scoped.decorator.ts](../../../../backend/src/core/owner-scoped.decorator.ts) | `@OwnerScoped()` and `@OwnerScopedController()` - **ported in #27** to `backend/src/core/owner-scoped.decorator.ts` |
| [current-owner.decorator.ts](../../../../backend/src/core/current-owner.decorator.ts) | `@CurrentOwner()` - injects the resolved context - **ported in #27** to `backend/src/core/current-owner.decorator.ts` |
| [min-org-role.decorator.ts](../../../../backend/src/core/min-org-role.decorator.ts) | `@MinOrgRole()` - declares a route's minimum role - **ported in #27** to `backend/src/core/min-org-role.decorator.ts` |
| [organization-membership-lookup.ts](../../../../backend/src/core/organization-membership-lookup.ts) | The `ORGANIZATION_MEMBERSHIP_LOOKUP` port the guard depends on - **ported in #27** to `backend/src/core/organization-membership-lookup.ts` |
| [parse-org-id.ts](../../../../backend/src/core/parse-org-id.ts) | `parseOrgId()` - parses `:orgId` from a **raw string**, so `1e3` is never coerced - **ported in #27** to `backend/src/core/parse-org-id.ts` |
| [parse-id.ts](../../../../backend/src/core/parse-id.ts) | The generic strict id parser `parseOrgId()` builds on - **ported in #26** to `backend/src/core/parse-id.ts` |

`owner-context.ts` is also where the `OwnerContext` and `OwnerScope` types live - the documentation
gave their shape without naming the declaring file.

## 5. Core - authentication gate

Not part of the organizations feature, but the organization routes do not work without it.

Every file in this section is **already in citadel, no port** (#26): the sample copies were
identical, or differed only by the `WARD_*` vs `CITADEL_PLACEHOLDER_*` env prefix.

| File | Role |
|---|---|
| [jwt.guard.ts](../../../../backend/src/core/jwt.guard.ts) | `JwtGuard` - reads the `access_token` cookie, verifies signature and expiry with key rotation, validates the `sid` / `sub` claims, and loads `request.user` from the session |
| [session-lookup.ts](../../../../backend/src/core/session-lookup.ts) | The `SESSION_LOOKUP` port and its `SessionLookup` interface |
| [access-token-payload.ts](../../../../backend/src/core/access-token-payload.ts) | The `AccessTokenPayload` type - `{ sub, sid, username, isAdmin }` |
| [public.decorator.ts](../../../../backend/src/core/public.decorator.ts) | `@Public()` - the metadata key `JwtGuard` reads to skip verification |
| [boolean-metadata.ts](../../../../backend/src/core/boolean-metadata.ts) | `readBooleanMetadata()` - shared by `JwtGuard` and `OwnerContextGuard` |
| [current-user.decorator.ts](../../../../backend/src/core/current-user.decorator.ts) | `@CurrentUser()` - injects `request.user` |
| [secret-keys.ts](../../../../backend/src/core/secret-keys.ts) | `buildSecretKeys()` - the current and previous keys used by the rotation |
| [admin.guard.ts](../../../../backend/src/core/admin.guard.ts) | `AdminGuard` - the **global admin** guard, unrelated to organization roles |
| [admin-only.decorator.ts](../../../../backend/src/core/admin-only.decorator.ts) | `@AdminOnly()` - the counterpart of `AdminGuard` |

`admin.guard.ts` and `admin-only.decorator.ts` are included for contrast only: the global admin
grants **no** organization access. If the replica drops the platform admin concept entirely, these
two can be omitted along with their references.

## 6. Core - body validation

| File | Role |
|---|---|
| [strict-validation.pipe.ts](../../../../backend/src/core/strict-validation.pipe.ts) | `@StrictBody()` - rejects unknown body fields, which is what closes the body as an owner source - **ported in #26** to `backend/src/core/strict-validation.pipe.ts` |

This file is the reason a `role` or `organizationId` in a request body answers `400`. Without it, a
plain `@Body()` would accept those fields silently.

## 7. Core - cache policy

| File | Role |
|---|---|
| [cache-class.ts](./code_sample/backend/src/core/cache-class.ts) | The `CacheClass` enum - `Never`, `UserScoped`, `Public` |
| [cache-policy.decorator.ts](../../../../backend/src/core/cache-policy.decorator.ts) | `@CachePolicy(CacheClass)` - declared on the organization controller - **already in citadel, no port** |
| [cache-policy.interceptor.ts](./code_sample/backend/src/core/cache-policy.interceptor.ts) | Emits `X-Skip-Cache` and `Cache-Control` |
| [cache-invalidation.decorator.ts](../../../../backend/src/core/cache-invalidation.decorator.ts) | `@CacheInvalidation()` - declared on the write routes - **ported in #27** to `backend/src/core/cache-invalidation.decorator.ts` |
| [cache-invalidation.interceptor.ts](../../../../backend/src/core/cache-invalidation.interceptor.ts) | The invalidation interceptor - **ported in #27** to `backend/src/core/cache-invalidation.interceptor.ts` |
| `cache-token.service.ts` | Formerly the per-caller token behind `user-scoped` - **removed in #42** (unused: the proxy's [AccessTokenRequestHasher](../../../../proxy/extension/lib/cache/AccessTokenRequestHasher.php) derives the per-caller key from the `access_token` cookie) |

## 8. Tests - organizations

Base: `backend/src/auth/tests/`.

| File | Covers |
|---|---|
| [organization.service.spec.ts](../../../../backend/src/auth/tests/organization.service.spec.ts) | `OrganizationService` - create, rename, the single-writer rule - **ported in #28** |
| [organization-response.spec.ts](../../../../backend/src/auth/tests/organization-response.spec.ts) | The five-field serializer - **ported in #28** |
| [organization-name.dto.spec.ts](../../../../backend/src/auth/tests/organization-name.dto.spec.ts) | Name validation, including the code-point limit - **ported in #28** |
| [organization.controller.create.e2e-spec.ts](../../../../backend/src/auth/tests/organization.controller.create.e2e-spec.ts) | `POST /orgs.json` - the `201` and `role: "owner"` - **ported in #28** |
| [organization.controller.read.e2e-spec.ts](../../../../backend/src/auth/tests/organization.controller.read.e2e-spec.ts) | `GET /orgs.json` and `GET /orgs/:orgId.json` - **ported in #28** |
| [organization.controller.rename.e2e-spec.ts](../../../../backend/src/auth/tests/organization.controller.rename.e2e-spec.ts) | `PATCH /orgs/:orgId.json`, including the `400` > `404` > `403` order - **ported in #28** |
| [organization.controller.not-found.e2e-spec.ts](../../../../backend/src/auth/tests/organization.controller.not-found.e2e-spec.ts) | The uniform `404` across every failure case - **ported in #28** |
| [organization-invalidation.spec.ts](../../../../backend/src/auth/tests/organization-invalidation.spec.ts) | Cache invalidation on write - **ported in #28** |
| [organization.controller.e2e-test-support.ts](../../../../backend/src/auth/tests/organization.controller.e2e-test-support.ts) | Shared fixtures for the controller specs above - **ported in #28** |
| [owner-scoped.e2e-spec.ts](../../../../backend/src/auth/tests/owner-scoped.e2e-spec.ts) | The owner-scoped contract end to end - **ported in #28** |
| [owner-scoped.e2e-test-support.ts](../../../../backend/src/auth/tests/owner-scoped.e2e-test-support.ts) | Fixtures for the above - **ported in #28** |
| [repo-mock.test-support.ts](../../../../backend/src/auth/tests/repo-mock.test-support.ts) | Repository mocks used by the service specs - **already in citadel, no port** |
| [support/](../../../../backend/src/auth/tests/support/) | Shared test support - **reconciled in #28** (`build-auth-test-app.ts`, `in-memory-repo.ts`; `in-memory-organization-repos.ts` ported; the rest already in citadel) |

## 9. Tests - core

Base: `backend/src/core/tests/`.

| File | Covers |
|---|---|
| [org-role.spec.ts](../../../../backend/src/core/tests/org-role.spec.ts) | `hasMinRole()` ranking and the 403 body - **ported in #27** to `backend/src/core/tests/org-role.spec.ts` |
| [owner-context.spec.ts](../../../../backend/src/core/tests/owner-context.spec.ts) | `ownerWhere()` and `ownerSqlWhere()` - **ported in #27** to `backend/src/core/tests/owner-context.spec.ts` |
| [owner-context.guard.spec.ts](../../../../backend/src/core/tests/owner-context.guard.spec.ts) | The guard: resolution order, 404 before 403 - **ported in #27** to `backend/src/core/tests/owner-context.guard.spec.ts` |
| [owner-scoped.decorator.spec.ts](../../../../backend/src/core/tests/owner-scoped.decorator.spec.ts) | `@OwnerScoped()` and `@OwnerScopedController()` - **ported in #27** to `backend/src/core/tests/owner-scoped.decorator.spec.ts` |
| [owner-scoped.module.e2e-spec.ts](../../../../backend/src/core/tests/owner-scoped.module.e2e-spec.ts) | Module wiring of the owner-scoped mechanism - **ported in #27** to `backend/src/core/tests/owner-scoped.module.e2e-spec.ts` |
| [**min-org-role.coverage.spec.ts**](../../../../backend/src/core/tests/min-org-role.coverage.spec.ts) | **A coverage spec** - fails the build on an owner-scoped write without `@MinOrgRole`, or with an unknown role - **ported in #27** to `backend/src/core/tests/min-org-role.coverage.spec.ts` |
| [**owner-scoped.coverage.spec.ts**](../../../../backend/src/core/tests/owner-scoped.coverage.spec.ts) | **A coverage spec** - fails the build on a plain `@Body()` or an owner-scoped route declared `public` - **new in #27** (not in the original) |
| [**cache-invalidation.coverage.spec.ts**](../../../../backend/src/core/tests/cache-invalidation.coverage.spec.ts) | **A coverage spec** - fails the build on any write route without a cache-invalidation declaration, or a membership write not using the membership builder - **new in #27** (not in the original), widened in #42 |
| [cache-invalidation.interceptor.spec.ts](../../../../backend/src/core/tests/cache-invalidation.interceptor.spec.ts) | The invalidation interceptor: reads skipped, owner/paths/none resolution, unsafe paths dropped, no header on error - **new in #27** (not in the original) |
| [parse-org-id.spec.ts](../../../../backend/src/core/tests/parse-org-id.spec.ts) | `parseOrgId()`, including the `1e3` case - **ported in #27** to `backend/src/core/tests/parse-org-id.spec.ts` |
| [parse-id.spec.ts](../../../../backend/src/core/tests/parse-id.spec.ts) | The generic id parser - **ported in #26** to `backend/src/core/tests/parse-id.spec.ts` |
| [current-owner.decorator.spec.ts](../../../../backend/src/core/tests/current-owner.decorator.spec.ts) | `@CurrentOwner()` - **ported in #27** to `backend/src/core/tests/current-owner.decorator.spec.ts` |
| [current-user.decorator.spec.ts](../../../../backend/src/core/tests/current-user.decorator.spec.ts) | `@CurrentUser()` - **already in citadel, no port** |
| [strict-validation.pipe.spec.ts](../../../../backend/src/core/tests/strict-validation.pipe.spec.ts) | `@StrictBody()` rejecting unknown fields - **ported in #26** to `backend/src/core/tests/strict-validation.pipe.spec.ts` (extended with edge cases) |
| [jwt.guard.spec.ts](../../../../backend/src/core/tests/jwt.guard.spec.ts) | The `401` gate, key rotation, session lookup - **already in citadel, no port** (env prefix only) |
| [admin.guard.spec.ts](../../../../backend/src/core/tests/admin.guard.spec.ts) | `AdminGuard` - the global admin path - **already in citadel, no port** |
| [http-exception.filter.spec.ts](../../../../backend/src/core/tests/http-exception.filter.spec.ts) | The uniform error body shape - **already in citadel, no port** |
| [cache-invalidation.decorator.spec.ts](../../../../backend/src/core/tests/cache-invalidation.decorator.spec.ts) | `@CacheInvalidation()` - **ported in #27** to `backend/src/core/tests/cache-invalidation.decorator.spec.ts` |
| `cache-token.service.spec.ts` | Spec of the former cache token service - **removed in #42** with it |
| [app.module.spec.ts](../../../../backend/src/core/tests/app.module.spec.ts) | Global guard registration order - `JwtGuard` before `OwnerContextGuard`; since #28 also that `AuthModule` binds `ORGANIZATION_MEMBERSHIP_LOOKUP` to `OrganizationService` - **already in citadel, no port** (env prefix only) |
| [support/](../../../../backend/src/core/tests/support/) | Shared test support (`route-discovery.ts`, used by every coverage spec) - **ported in #27** to `backend/src/core/tests/support/`, with citadel's `KNOWN_CONTROLLERS` |

The three coverage specs (`min-org-role`, `owner-scoped` and `cache-invalidation`) are the files the
project documentation referred to without ever naming. They are the most important test files in
this list: without them, a new route can silently opt out of the owner-scoped contract (no role, a
plain `@Body()`, a `public` cache class or no invalidation) while the whole suite stays green.

## 10. Bank reference for role enforcement

In the original, `bank` was the only owner-scoped module, so its tests were the working example of
the `@MinOrgRole` matrix applied to a real domain. In citadel, the live [Todo module](../../modules/todo.md)
plays that role, and both files were ported to it.

| File | Covers |
|---|---|
| [backend/src/todo/tests/org-roles.e2e-spec.ts](../../../../backend/src/todo/tests/org-roles.e2e-spec.ts) | Organization roles applied across an owner-scoped module - **ported in #31** from `bank/tests/org-roles.e2e-spec.ts` (bank-specific blocks dropped) |
| [backend/src/todo/tests/support/owner-matrix.ts](../../../../backend/src/todo/tests/support/owner-matrix.ts) | The owner-context 404 matrix and role fixtures as data - **ported in #31** from `bank/tests/support/owner-matrix.ts` (accounts → lists, transactions → items) |

These two are optional. Include them only if the replica keeps an owner-scoped module; they are not
required for the organizations routes themselves.

## Minimum set for a working backend

If the goal is a runnable feature rather than a complete mirror:

1. The three entity files.
2. `organization.service.ts`, `organization.controller.ts`, `organization-response.ts`,
   `organization-invalidation.ts`, `organization-name.dto.ts`, `auth.module.ts`.
3. `org-role.ts`, `owner-context.ts`, `owner-context.guard.ts`, `parse-org-id.ts`, `parse-id.ts`,
   `error-codes.ts`.
4. `owner-scoped.decorator.ts`, `current-owner.decorator.ts`, `min-org-role.decorator.ts`,
   `organization-membership-lookup.ts`, `strict-validation.pipe.ts`.
5. `jwt.guard.ts`, `session-lookup.ts`, `access-token-payload.ts`, `public.decorator.ts`,
   `boolean-metadata.ts`, `secret-keys.ts`.
6. `cache-class.ts`, `cache-policy.decorator.ts`, `cache-policy.interceptor.ts`.

That is **29 files** - the build passes and the four routes work. Everything else in this part is
tests, cache invalidation on write, or the global-admin contrast.

## Checklist

| Group | Files | Done |
|---|---|---|
| Entities | 3 | |
| Service, controller, response, DTO, module | 6 | |
| Core - roles and errors | 2 | |
| Core - owner context | 8 | |
| Core - authentication gate | 9 | |
| Core - body validation | 1 | |
| Core - cache policy | 6 | |
| Tests - organizations | 12 + dir | |
| Tests - core | 17 + dir | |
| Bank reference | 2 | |
