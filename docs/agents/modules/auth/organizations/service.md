# `OrganizationService`

Part of [Auth — Organizations](../organizations.md).

`auth/organization/organization.service.ts`, exported by `AuthModule`. It is the **only** writer of
memberships; other modules read memberships only through it, never by querying the tables.

| Method | Behaviour |
|---|---|
| `create(userId, name)` | Writes the organization and its single `owner` membership in one `manager.transaction` (both rolled back on failure). The role is always `owner`, never taken from input; the caller always owns what they create. No cap, no dedupe |
| `listForUser(userId)` | The user's organizations with their role in each, ordered by id (empty for zero organizations), no pagination |
| `findMembership(userId, orgId)` | The membership plus its organization, or `null` for a non-member / unknown organization — no branch distinguishes the two. Used by `GET /orgs/:orgId.json` and `rename` |
| `findRole(userId, orgId)` | Implements `OrganizationMembershipLookup`: one lookup on the unique key, `null` for a non-member (same cost for an unknown organization, so ids cannot be enumerated) |
| `rename(userId, orgId, name)` | Uniform 404 (`ownerNotFound()`) for a non-member, then uniform 403 (`orgRoleForbidden()`) below `admin`; last write wins among admins/owners |

- **Transactions.** Only `create` spans two rows: a membership insert outside the transaction could
  leave an organization with no member, unreachable by anyone. `rename` is a single-row update.
- **Where the rename role check lives.** The organization routes are not owner-scoped (they *are*
  the organization), so `@MinOrgRole` does not apply; `rename` checks the role itself, membership
  first, with the same `hasMinRole()` / `orgRoleForbidden()` the guard uses, so the 403 is
  identical. This is the template for the organization surface only: routes **under** an
  organization use `@OwnerScopedController` and `@MinOrgRole`, never a copy of this check.
- No global-admin bypass (`User.isAdmin` grants no organization access), no caching between
  requests, and names are never logged.

## The port binding

`AuthModule` provides Core's `ORGANIZATION_MEMBERSHIP_LOOKUP` port with
`{ provide: ORGANIZATION_MEMBERSHIP_LOOKUP, useExisting: OrganizationService }` and exports it
together with `OrganizationService`. `useExisting` keeps **one** service instance shared by the
controller and the global `OwnerContextGuard` (declared in `AppModule`), which resolves real roles
through it; `core/` still never imports `auth/`. A `useFactory` or a second provider entry would
silently build a second instance, so the guard and the controller could disagree as soon as the
service held any state.

## Response

`organization-response.ts` (`serializeOrganization`) is an **allowlist**: exactly
`{ id, name, role, created_at, updated_at }` on all four routes, the list being a bare array of
that shape (no envelope, no pagination metadata). A new entity column is private until it is added
there explicitly.

- **`role` is the caller's** role in that organization, not "the owner's role": the same URL
  returns different bodies to different callers, which is why the GETs can never be `public`.
- **Never in a response:** member lists or counts, the owner's identity, any other user's id,
  membership ids, `isAdmin`. A member list, if ever needed, belongs in a dedicated endpoint, not a
  nested field, or the four routes become an enumeration surface.
