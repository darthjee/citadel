# Create the parts

Create `docs/agents/modules/auth/organizations/` with seven files, moving each section of `organizations.md` verbatim according to the section map in [plan.md](../plan.md):

- `model-and-roles.md` — Design principles (with What exists today, Current limitations) and Terminology.
- `tables.md` — Tables with its three subsections.
- `service.md` — `OrganizationService`, The port binding, Response.
- `routes.md` — Routes (`OrganizationController`): table, name rules, cache bullet.
- `frontend.md` — Frontend and all nine subsections.
- `edge-cases.md` — Edge cases and Nothing is deletable.
- `testing.md` — Testing, including "Rules the tests must keep encoding".

Each part opens with a single `#` title (promote the moved `##` to `#` and each `###` to `##`, so subsection anchors such as `#the-port-binding` keep their slug) and may add one line linking back to the hub `../organizations.md`. Rewrite every relative link one level deeper, and the internal `#nothing-is-deletable` link to `edge-cases.md#nothing-is-deletable`. No rewording, merging or dropping.

## Files to Change
- `docs/agents/modules/auth/organizations/model-and-roles.md` — new
- `docs/agents/modules/auth/organizations/tables.md` — new
- `docs/agents/modules/auth/organizations/service.md` — new
- `docs/agents/modules/auth/organizations/routes.md` — new
- `docs/agents/modules/auth/organizations/frontend.md` — new
- `docs/agents/modules/auth/organizations/edge-cases.md` — new
- `docs/agents/modules/auth/organizations/testing.md` — new
