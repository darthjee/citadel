# Tables

Part of [Auth — Organizations](../organizations.md).

Created by `database/migrations/20261107120015-auth-create-organizations.ts` (runs after
`20261019120014`, and after the users migration its foreign key needs; `down()` drops the
memberships table, then the organizations table). The `auth_` prefix follows the module's table
ownership.

| Table | Entity | Columns |
|---|---|---|
| `auth_organizations` | `entities/organization.entity.ts` (`Organization`) | `id`, `name` (`varchar(255)`, **not unique**, not indexed), `created_at`, `updated_at` |
| `auth_organization_memberships` | `entities/organization-membership.entity.ts` (`OrganizationMembership`) | `id`, `organization_id`, `user_id`, `role` (`varchar(16)`: `user` / `admin` / `owner`, no default), `created_at`, `updated_at` |

Constraints on `auth_organization_memberships`:

- unique index `idx_auth_organization_memberships_organization_id_user_id` on
  `(organization_id, user_id)` — at most one membership (one role) per user per organization; also
  the membership/role lookup;
- index `idx_auth_organization_memberships_user_id` — "list my organizations";
- **real** foreign keys (all three tables are owned by `auth`, unlike the module's logical user
  references): `organization_id` → `auth_organizations.id` and `user_id` → `auth_users.id`, both
  `ON DELETE RESTRICT`, never `CASCADE`. A user or organization that still has a membership cannot
  be deleted. `RESTRICT` protects rows, not tables: a migration rollback works normally.

## Invariants

| Invariant | Held by |
|---|---|
| Exactly one `owner` per organization | `OrganizationService#create` being the only membership writer — **no** partial unique index on `role = 'owner'` |
| An organization always has at least one membership | `create` writes both rows in one transaction |
| One membership per user per organization | The unique `(organization_id, user_id)` index |
| The role is never taken from input | `create` hard-codes `owner`; nothing else writes a role |

"Exactly one owner" is the fragile one: nothing in the schema catches a mistake, so any future
membership writer (invite, join, transfer, role change) must preserve it inside its own
transaction.

## What the tables deliberately do not have

No owner column (it would duplicate the membership role and could disagree with it), no
`created_by`, no `slug` (routes address by `id`), no description or settings, no status,
`archived_at` or `deleted_at` (no lifecycle), no `member_count`, no unique or index on `name`
(duplicates are legal and nothing looks an organization up by name), no `is_personal`.

## Logical references from owner-scoped modules

A user-or-organization-owned module references `auth_organizations.id` **logically** (no FK), from
its owner-root table: `todo_lists.organization_id`, next to `user_id`, with a CHECK that exactly one
is set. See [Owner context — Ownership model](../../../architecture/owner-context.md#ownership-model-for-modules)
and [Todo — Ownership](../../todo.md#ownership). Such modules add a column, never an
organization-related entity.
