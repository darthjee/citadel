# Product Definitions

**Status: stub.** Citadel Placeholder is a template for a web application (NestJS backend + React/Vite
frontend). Only the generic, template-level decisions are recorded below; each project derived
from this template fills in its own product definitions. This file is the canonical place for
the `product-owner`, `data-access`, and `security` agents to check "is this decided yet?" —
anything not listed here should be treated as undecided and flagged.

## What's already decided (template-level)

- **Accounts and login**: users log into Citadel Placeholder itself with username/password, backed by a JWT
  `access_token` cookie and a rotating refresh token, either directly or by having an
  already-logged-in device approve the login through the device-authorization flow (see
  [Auth](modules/auth.md) and [Flow](flow.md)).
- **User approval**: every account carries a status, `pending`, `approved` or `denied`, and
  **only `approved` accounts are authenticated**. Admin approval of new self-registrations is
  optional (`CITADEL_PLACEHOLDER_USER_APPROVAL_REQUIRED`, off by default); it only decides the
  status a new registration starts with. Admins review accounts from the admin users page: they
  approve `pending` accounts and deny any account except their own (**admins may deny other
  admins**; only self-deny is refused). `denied` is final: un-deny is **rejected** as a
  feature, not postponed, and only a manual DB change leaves `denied`. See
  [User approval](modules/auth/user-approval.md).
- **Admin tooling**: narrowly-scoped admin UI/endpoints are allowed, gated behind the admin role
  and `@AdminOnly()` — this is not general admin-panel scaffolding.
- **Transactional email**: sent through the always-on [Mail](modules/mail.md) module (disabled
  by default; log-and-skip).
- **Env vars for the framework**: simple env-driven config, read once at boot (no hidden env
  reads inside classes) — `CITADEL_PLACEHOLDER_SECRET_KEY` (session/cookie signing), `CITADEL_PLACEHOLDER_ALLOWED_ORIGINS`
  (CORS allowlist, falling back to `FRONTEND_BASE_URL`'s origin — format and production wildcard
  rule in [Environment Variables](environment-variables.md)),
  `CITADEL_PLACEHOLDER_USER_APPROVAL_REQUIRED` (new registrations start `pending` when exactly
  `true`), `NODE_ENV`/`DEBUG`.
- **User-or-organization ownership**: domain data may be owned by a single user (personal) or by
  an organization. Organizations are optional (registration creates none); any approved user may
  create one and becomes its only `owner`; members have a role, `user` < `admin` < `owner`, that
  is re-read on every request and never taken from input; the global admin grants no
  organization access; a non-member gets the same uniform `404` as an unknown resource, a member
  below the required role the uniform `403`. There is no member management, no deletion and no
  creation cap yet. See [Organizations](modules/auth/organizations.md) and
  [Owner context](architecture/owner-context.md); the [Todo](modules/todo.md) module is the
  worked example.

## Product specifics

_To be defined by the project built from this template._

- **What the app is** and its core value.
- **Entities**: the domain entities and what each one represents.
- **Ownership kind per module**: whether each module is user-owned or user-or-organization-owned
  (built on [Owner context](architecture/owner-context.md)), and its owner-root entity.
- **Roles**: the minimum organization role (`user` / `admin`) of each action, and any role
  beyond regular user/admin.
- **Editing rules**: who may create, update, or delete each entity.

## Deferred (future, not current scope)

- **User-approval notifications**: approve and deny send no email, and admins are not alerted
  of new pending registrations.
- **Pagination of the admin user listing** (`POST /admin/users/search.json` is unpaginated).

## What's still open

- The project's domain data model and everything downstream of it: entity definitions, which
  ownership kind each module uses (the user-or-organization mechanism itself ships with the
  template), per-action roles, editing rules, and the API endpoint shape.

## Once the data model is decided

- Fill in "Product specifics" above with entity definitions, the ownership kind of each module,
  roles, and editing rules.
- Update `docs/agents/index.md`/`summary.md` to describe this file's real content instead of a
  stub.
- Write `docs/agents/access-control.md` (or fold access rules into this file).
- Update `.claude/agents/product-owner.md` and `.claude/agents/data-access.md` to reference the
  real rules instead of "flag by default."
