# Trim the user-approval Reference section

In `docs/agents/modules/auth/user-approval.md`, section `## Reference` (~lines 139-157):

- Keep the "Ported from Kerghan's user-approval flow:" lead-in, the Kerghan feature-page link (`blob/main/docs/agents/modules/auth/user-approval.md`), and the "Citadel adaptations: …" paragraph.
- Remove the bullets for the Kerghan epic #389 / docs fold #394, the four Kerghan commit links, and the Citadel epic #1.
- With one bullet left, rewrite the lead-in as a single sentence, e.g. "Ported from Kerghan's user-approval flow ([feature page](…))."

## Files to Change
- `docs/agents/modules/auth/user-approval.md` — drop the issue and commit links from Reference.
