# Organizations — Model and roles

Part of [Auth — Organizations](../organizations.md).

## Design principles

- **Two entities, no owner column.** `Organization` (a name and timestamps) and
  `OrganizationMembership` (user, organization and **role**). Ownership lives only in the
  membership role, so the organization row cannot contradict it.
- **Exactly one owner per organization**, its creator. Not a database constraint: it holds because
  `OrganizationService#create` is the only code that writes memberships, and it writes exactly one
  `owner` row in the same transaction as the organization.
- **Organizations are optional.** Registration creates none; zero organizations is the **normal**
  state, not a degenerate one (tests and fixtures should treat it as the default). A user creates
  one explicitly with `POST /orgs.json` (the switcher's **+ Create organization**).
- **The active context lives in the URL.** Personal: backend `/<module>/...`, UI `#/<module>/...`.
  An organization: backend `/orgs/:orgId/<module>/...`, UI `#/orgs/:orgId/<module>/...`. Several
  tabs can therefore work in different contexts at once, and links are shareable.
- **One ownership kind per module**: user-owned, or user-or-organization-owned (see
  [the ownership model](../../../architecture/owner-context.md#ownership-model-for-modules)).
- **Roles are enforced**, not decorative, and never come from input; the global admin grants no
  organization access. See [Roles](../../../architecture/owner-context.md#roles).

### What exists today

- **create** — any approved user (`POST /orgs.json`); the caller becomes `owner`;
- **rename** — `admin` or `owner` (`PATCH /orgs/:orgId.json`);
- **list** — the caller's organizations (`GET /orgs.json`);
- **read one** — `GET /orgs/:orgId.json`.

### Current limitations

- **No member management.** There is no way to join, invite, list members, leave, change a role or
  transfer ownership, so **every organization has exactly one member: its owner**, and every
  listed `role` is `owner` today.
- **No deletion.** No organization, membership or member user can be deleted (see
  [Nothing is deletable](edge-cases.md#nothing-is-deletable)).
- **No creation cap or rate limit.** A user may create any number of organizations, as fast as the
  platform accepts requests, and `GET /orgs.json` is not paginated.
- **No moving or sharing of records** between owners, and **no authorship trail** (`created_by`).

## Terminology

| Term | Meaning |
|---|---|
| **owner** (role) | The highest membership role, `OrganizationMembership.role = 'owner'` (`OrgRole`) |
| **owner** (of a record) | The user or organization a domain record belongs to: its `user_id` / `organization_id` (`OwnerContext` / `OwnerScope` in code) |
| **Personal** | A **context label**: the JWT user working on their own data. Not an organization, not a flag, not a row, not a fourth role (its effective role is `owner`) |
| **membership** | Short for `OrganizationMembership` |
| **global admin** | `User.isAdmin`, a platform flag. Grants **no** organization access |

The two "owners" are unrelated: an organization's records are owned by the organization, not by
the member holding the `owner` role, and an organization record has `user_id` `NULL` even though a
member created it.

Terms that do **not** exist: `OrganizationOwner`, `OrganizationInvite`, `OrganizationSettings`
(no such entities); `owner_id`, `created_by`, `slug`, `member_count`, `is_personal` (no such
columns); a personal organization; an owner-only action.
