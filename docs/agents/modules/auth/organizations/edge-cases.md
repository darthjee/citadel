# Edge cases

Part of [Auth — Organizations](../organizations.md).

- **Zero organizations.** `GET /orgs.json` answers `200 []` (never `404` or `null`); the switcher
  shows Personal and **+ Create organization** with no error; the context is Personal.
- **User status.** `pending` and `denied` users are refused at `JwtGuard` with the same `401` body
  as any other gate rejection, so they never reach a `404` or `403` and learn nothing about
  organizations. A denied user keeps their memberships (nothing removes them); the organization's
  data stays, owned by the organization, unreachable by them.
- **Membership lost or role lowered mid-session.** The backend applies it on the next request
  (uniform `404`, or `403` for a lower role). A cached `GET /orgs.json` or the frontend's list may
  still name the organization or the old role until invalidated or refreshed by a `403`: UX lag,
  never a data leak, since every request is re-authorized.
- **Stale remembered context** (membership lost, hand-edited storage, `localStorage` throwing):
  dropped at entry because it is not in the loaded list, or ignored by the `try`/`catch`; another
  account on the same browser uses a different key.
- **Malformed `:orgId`** (`0`, `007`, `abc`, `1e3`, `1.5`, `2147483648`): uniform `404` on the
  backend; `not-found` without a request on the frontend. `2147483647` is accepted by both.
- **Foreign or unknown organization**, or a non-member global admin: the identical uniform `404`.
- **Duplicate names** are legal (same user or different users, on create or rename): a name is a
  label, not an identifier, so two switcher entries may read identically.
- **Concurrent renames:** last write wins (no locking, version column or `If-Match`); both callers
  get `200`. **Concurrent creates** with the same name create two organizations.
- **Name boundaries:** `""` and `"   "` → `400`; `"  Acme  "` is stored as `Acme`; 255 code points
  pass and 256 fail, including 255 emoji (510 UTF-16 units) which **pass**; a `Cc` character
  (e.g. `\u0007`) → `400`; `<script>…</script>` is stored and rendered literally.

## Nothing is deletable

No organization row can be deleted (`ON DELETE RESTRICT` while its `owner` membership exists, and
no code removes memberships); no user who belongs to an organization can be deleted; there is no
endpoint or service method to delete a membership or close an organization. Because owner-scoped
modules reference organizations logically (no FK), deleting an organization would not cascade or
be blocked by those modules' rows; any future closing must decide what happens to that data
first.
