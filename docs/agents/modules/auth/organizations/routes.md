# Routes (`OrganizationController`)

Part of [Auth — Organizations](../organizations.md).

`auth/organization/organization.controller.ts` — thin, no path prefix, JWT-protected, not owner-scoped. Full
contract (bodies, `:orgId` parsing, check order, errors): [routes/orgs.md](../../../backend/routes/orgs.md).

| Route | Who | Cache class | Invalidates | Response |
|---|---|---|---|---|
| `GET /orgs.json` | any approved user (own list) | `user-scoped` | — | `200 [organization]`, ordered by id |
| `POST /orgs.json` | any approved user | `never` | `/orgs.json` | `201 organization` with `role: "owner"` |
| `GET /orgs/:orgId.json` | any member | `user-scoped` | — | `200 organization` |
| `PATCH /orgs/:orgId.json` | `admin` or `owner` | `never` | `/orgs.json`, `/orgs/<id>.json` | `200 organization` |

- **Name rules** (`dto/organization-name.dto.ts`, `OrganizationNameDto`, the only body field):
  trimmed, non-empty, at most 255 **code points** (`MaxCodePoints`, `core/validation/string-validators.ts`),
  no Unicode control characters (`Cc`). Other Unicode (accents, emoji, CJK) is allowed; names are
  not unique.
- **Cache:** the GETs are cached per caller by the proxy; the writes are never stored and, on
  success, send `X-Cache-Invalidate` (`organization-invalidation.ts`; never `/orgs`, whose
  recursive clear would wipe every organization's tree). Any future membership or role write must
  use `organizationMembershipInvalidation`. Navi warms nothing. See
  [API Caching](../../../architecture/caching.md#owner-scoped-and-organization-routes).
