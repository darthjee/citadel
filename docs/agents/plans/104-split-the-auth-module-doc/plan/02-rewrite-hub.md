# Rewrite the hub

Replace the body of `docs/agents/modules/auth.md` with:

1. `# Module — Auth` and the original intro paragraph, verbatim.
2. A `## Parts` list: one summary line per part with its link, in the style of `docs/agents/summary.md` and the security hub (`docs/agents/architecture/security.md`). Order: routes, admin user routes, entities, JWT/refresh-token flow, session-lookup gate, device authorization, admin authorization, events, testing.
3. A pointer to the two existing sub-pages ([User approval](auth/user-approval.md), [Organizations](auth/organizations.md)), so the hub covers the whole `modules/auth/` folder.
4. A one-line CSRF entry replacing `## CSRF protection`: CSRF posture lives in [`architecture/security/csrf.md`](../architecture/security/csrf.md).

The hub has no route table, because the classic table moves to `routes.md`. Target size is about 20–30 lines.

## Files to Change

- `docs/agents/modules/auth.md` — becomes the hub
