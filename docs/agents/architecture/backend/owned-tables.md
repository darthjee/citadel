# Architecture — Backend — Owned tables

Part of [Architecture — Backend](../backend.md).

## Owned tables

Each module owns its tables under a distinct prefix (see [Modular Pattern](../modular-pattern.md)
for the rule) — Auth and Todo own tables today (Mail has no HTTP surface and no entities, see
`docs/agents/modules/mail.md`). Column-level detail lives in `docs/agents/modules/auth/entities.md`,
not repeated here.

| Table | Module | Notes |
|---|---|---|
| `auth_users` | Auth | |
| `auth_refresh_tokens` | Auth | |
| `auth_authorization_requests` | Auth | `user_id` is a logical FK (no physical FK, no cross-module JOIN) — `NULL` when the request's username didn't resolve to a real user |
| `auth_account_edit_lockouts` | Auth | `user_id` is a logical FK (no physical FK, no cross-module JOIN), unique — one row per user, upserted in place |
| `auth_password_recovery_requests` | Auth | Append-only `recover.json` request log (`email_hash`, `request_ip`, `created_at`) counted by the recovery throttle; no user FK, never stores the plaintext email. Not pruned yet (#125) |
| `auth_organizations` | Auth | No owner column — ownership lives in the membership role. See [Organizations — Tables](../../modules/auth/organizations/tables.md) |
| `auth_organization_memberships` | Auth | `organization_id`/`user_id` are **real** FKs (all three tables are owned by Auth), `ON DELETE RESTRICT`; unique `(organization_id, user_id)` |
| `todo_lists` | Todo | `user_id`/`organization_id` are logical FKs (cross-module), exactly one set (CHECK). See [Todo](../../modules/todo.md) |
| `todo_items` | Todo | `list_id` is a **real** FK to `todo_lists` (same module), `ON DELETE RESTRICT` |
