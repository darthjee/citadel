# Routes — Organizations

Organization routes, served by `OrganizationController` (`auth/organization/organization.controller.ts`) with
**no path prefix** (`@Controller()`). Every route requires the default `JwtGuard` (no `@Public()`);
there is no `is_admin` bypass. The controller is thin; business logic lives in
`OrganizationService` (`auth/organization/organization.service.ts`). Module page:
[Organizations](../../modules/auth/organizations.md).

These routes are **not owner-scoped**: they are the organization itself, not a module mounted
under one. So `OwnerContextGuard` and `@MinOrgRole` do not apply; the controller parses `:orgId`
itself and the service checks membership and role (see
[Owner context](../../architecture/owner-context.md#the-three-enforcement-points)).

Cache: `@CachePolicy(CacheClass.Never)` at the controller level, narrowed to `user-scoped` on the
two GETs (cached per caller by the proxy: `X-Cache-Allow`, `Cache-Control: private, no-store`).
The writes send `X-Skip-Cache` and `Cache-Control: no-store` and, on a 2xx, `X-Cache-Invalidate`
with explicit paths (`organization-invalidation.ts`; never `/orgs`). See
[API Caching](../../architecture/caching.md#owner-scoped-and-organization-routes).

## Organization item

```json
{ "id": 1, "name": "Acme", "role": "owner",
  "created_at": "2026-11-01T09:12:44.000Z", "updated_at": "2026-11-01T09:12:44.000Z" }
```

Exactly these five fields (`serializeOrganization`, an allowlist), on every route. `role` is the
**caller's** role in that organization, so the same URL answers differently to different callers.
Never a member list or count, the owner's identity, another user's id, membership ids, a slug or
`isAdmin`.

## Endpoints

| Method & path | Who | Body | Success | Errors | Cache class | Invalidates |
|---|---|---|---|---|---|---|
| `GET /orgs.json` | any approved user | - | `200 [organization]` | `401` | `user-scoped` | - |
| `POST /orgs.json` | any approved user | `OrganizationNameDto` `{ name }` | `201 organization`, `role: "owner"` | `400`, `401` | `never` | `/orgs.json` |
| `GET /orgs/:orgId.json` | any member | - | `200 organization` | `401`, `404` | `user-scoped` | - |
| `PATCH /orgs/:orgId.json` | `admin` or `owner` | `OrganizationNameDto` `{ name }` | `200 organization` | `400`, `401`, `403`, `404` | `never` | `/orgs.json`, `/orgs/<id>.json` |

- **`GET /orgs.json`** lists the caller's organizations, each with the caller's role, **ordered by
  id**, as a bare array: no envelope, no pagination, no query parameters, no search or sort. Zero
  organizations (the normal state for a new user) answers `200 []`.
- **`POST /orgs.json`** creates the organization and the caller's `owner` membership in one
  transaction. The role is never read from input. No per-user cap, no dedupe (the same name twice
  creates two organizations), no rate limit.
- **`GET /orgs/:orgId.json`** returns the organization with the caller's role. Every miss is the
  uniform 404.
- **`PATCH /orgs/:orgId.json`** renames it; `name` and `updated_at` change, `role` stays the
  caller's. Last write wins: no locking, version column or `If-Match`.

## Body

`OrganizationNameDto` (`dto/organization-name.dto.ts`), taken only through `@StrictBody()`:

- `name` is the **only** field. Any other field — `role`, `organizationId`, `userId`, ... —
  answers `400 VALIDATION_FAILED`.
- `name` is trimmed, then required (whitespace-only fails), at most **255 code points** (an emoji
  counts once; `MaxCodePoints`), and free of Unicode control characters (`Cc`). Other Unicode is
  accepted; names are not unique.

## `:orgId` parsing

Read as a **raw string** (`@Param('orgId') rawOrgId: string`, never `ParseIntPipe`) and parsed by
`parseOrgId()`: only `^[1-9][0-9]*$` up to `2147483647`. `0`, `007`, `abc`, `1e3` (never coerced to
`1000`), `1.5`, an empty segment or a larger value answer the uniform 404, exactly like an unknown
organization.

## Check order

`JwtGuard` runs first: a missing cookie answers `401 Missing access token`; any other gate
rejection (bad or expired token, revoked session, `pending` or `denied` user) the identical
`401 Invalid or expired access token`. Then:

| Route | Order |
|---|---|
| `GET /orgs/:orgId.json` | `401` → `404` (malformed id, unknown, foreign, non-member, non-member global admin) |
| `PATCH /orgs/:orgId.json` | `401` → `400` body → `404` membership → `403` role below `admin` |

On `PATCH` the body is validated **before** `:orgId` is resolved, so an invalid body answers `400`
even for an unknown organization. That is safe: the `400` depends only on the body and cannot be
used to enumerate organizations. The `404` always precedes the `403`, so a non-member never gets a
`403` and a `403` never confirms that an organization exists. (Owner-scoped routes order their
guard checks first instead — see
[Owner context](../../architecture/owner-context.md#guard-flow-and-check-order).)

## Errors

Standard error body ([Error responses](../../architecture/backend/error-responses.md#error-responses)):

| Status | Code | Message | When |
|---|---|---|---|
| `400` | `VALIDATION_FAILED` | the validation messages (also in `details`) | invalid `name`, unknown body field |
| `401` | `UNAUTHORIZED` | `Missing access token` / `Invalid or expired access token` | `JwtGuard` |
| `403` | `FORBIDDEN` | `Forbidden` | a member below `admin` renaming |
| `404` | `NOT_FOUND` | `Not Found` | every `:orgId` miss |

The `403` and `404` bodies are uniform: they name neither the organization nor the required role,
and are identical across all the cases they cover.

```json
{ "error": { "code": "NOT_FOUND", "message": "Not Found" },
  "statusCode": 404, "timestamp": "2026-11-24T11:32:41.902Z" }
```
