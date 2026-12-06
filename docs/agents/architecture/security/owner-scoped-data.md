# Owner-scoped data

Domain data owned by a user or an organization, and the organizations themselves. The mechanism
(guard, check order, decorators, filters, roles) is in [Owner context](../owner-context.md); the
module in [Organizations](../../modules/auth/organizations.md). These are the security properties it
must keep.

## The 404 / 403 contract

- **Uniform 404.** Every resolution failure answers the same body (`NOT_FOUND` / `Not Found`):
  unknown, malformed (`parseId()` / `parseOrgId()`: `0`, `007`, `abc`, `1e3`, out of range) or
  foreign `:orgId`; a non-member; a non-member **global admin**; another owner's record; a child
  record under another root. The cases are indistinguishable, so neither organizations nor records
  can be enumerated.
- **Uniform 403** (`FORBIDDEN` / `Forbidden`, `orgRoleForbidden()`): only a **member** whose role is
  too low can reach it. It names neither the resource nor the required role.
- **404 before 403.** Membership is resolved before the role is compared; reversing them turns the
  route into an existence oracle. A body `400` may come before the `404` only when it depends on
  the body alone (the organization rename), or after the guard's `404`/`403` (owner-scoped
  routes): either way it reveals nothing.
- **Authentication first.** `pending`, `denied` and unauthenticated callers get the gate's `401`
  and never learn anything about organizations.

## No client-supplied owner or role

- The owner comes only from the URL: the JWT user on personal paths (which carry no user id, so
  another user's personal data cannot even be addressed), or `:orgId` **after** the membership
  check. Services receive the resolved `OwnerContext`, never a raw `organizationId` from the
  request.
- The role comes only from `OrganizationMembership.role` through `findRole()`, re-read on every
  request, never cached, never from a body, query parameter or header.
- `@StrictBody()` rejects any undeclared field (`role`, `organizationId`, `userId`, `user_id`, ...)
  with `400`; DTOs declare no owner or role field; `OrganizationService#create` hard-codes `owner`
  anyway.
- Responses are allowlist serializers: no owner columns, no member lists, no other user's id.

## The global admin grants nothing here

`User.isAdmin` (`AdminGuard` / `@AdminOnly()`) is a platform flag. There is **no `isAdmin`
bypass** anywhere in the owner path: a global admin who is not a member gets the uniform 404 like
anyone else. "An admin can see everything" is false for organizations and personal data.

## Personal data is owner-only

Personal data is visible to its owning user only: never to organization members (even of an
organization the owner belongs to) and never to the global admin. The separation is structural:
`ownerWhere()` / `ownerSqlWhere()` constrain **both** owner columns, and an organization record has
`user_id` `NULL`, so a personal query cannot return it.

## The user reference means owner, never creator

A record's `user_id` names its **owner**. An organization record is owned by the organization, not
by the member who created it (its `user_id` is `NULL`), so suspending or denying that member
orphans nothing. There is no `created_by` column and no authorship trail.

## Organization names

The only free-text field in the organization domain: trimmed, non-empty, at most **255 code
points** (not UTF-16 units: an emoji is two units but one code point, so a `name.length` check
would reject valid names), no Unicode control characters (`Cc`); other Unicode is allowed and
names are not unique. The backend stores the name as given (trimmed); escaping is the renderer's
job: the frontend renders names as React text only, never through `dangerouslySetInnerHTML`. Names
are never logged.

## Accepted gaps

- **No rate limit or cap on `POST /orgs.json`**: a user may create organizations as fast as the
  platform accepts requests, and the list is not paginated.
- **Logical references.** Owner-scoped modules reference `auth_organizations` without a foreign
  key, so the database would not stop an `organization_id` naming no organization. Today no
  organization can be deleted, so it cannot happen.
- **Cached reads after losing access.** A cache hit skips the backend guards (see
  [Per-caller proxy cache](./per-caller-cache.md)): a caller keeps reading their own already
  cached entries until they are invalidated or the token expires. No endpoint removes members or
  lowers roles yet; see [API Caching — Known limits](../caching.md#known-limits).

## What structural tests cannot catch

The [coverage specs](../owner-context.md#tests) catch structural opt-outs visible in decorators (a
missing `@MinOrgRole`, a plain `@Body()`, an owner-scoped `public` route, a write without an
invalidation). They pass while every one of these is broken:

| Missed failure | Why it slips through |
|---|---|
| A query without `ownerWhere()` | The query is well-formed; only the **absence** of a filter is wrong |
| A role or owner field in a DTO | `@StrictBody()` is present; the DTO merely declares a field it should not |
| A `403` thrown before the `404` | Both exist; only their order is wrong |
| A `404` body that differs by case | Each throw is uniform; the set of throws is not |
| A service receiving a raw `organizationId` | Valid TypeScript |
| A cached role | A performance choice, not a decorator violation |

That gap is what the review checklist and the e2e assertions in
[Owner context — Tests](../owner-context.md#what-to-assert) are for.
