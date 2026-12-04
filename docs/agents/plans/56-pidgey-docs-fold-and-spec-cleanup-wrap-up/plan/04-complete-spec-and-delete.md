# Complete the spec and delete the folder
- `docs/agents/specs.md`:
  - **Active specs**: remove the Pidgey row. The section reads "none", following the hub's convention.
  - **Completed specs**: add a row in the existing shape: "Pidgey email provider (a second `EmailMethod` backed by `pidgey-client`); specs were `specs/pidgey/`, removed by #56". Folded into: `modules/pidgey.md`, `modules/mail.md`, `environment-variables.md` and `architecture/modular-pattern.md`, all as relative links. Epic: #53.
- Delete `docs/agents/specs/pidgey/` (README.md, mail-changes.md, pidgey-module.md, security.md, tooling.md).
- Verify:
  - `grep -rn "specs/pidgey" docs` matches only the Completed-specs row;
  - every relative markdown link in the touched files resolves to an existing file;
  - `docs/agents/external.md` no longer says "Not used by Citadel Placeholder yet" for Pidgey;
  - no example contains a real-looking token or a non-`https` Pidgey base URL.

## Files to Change
- `docs/agents/specs.md` — move the Pidgey entry from Active to Completed
- `docs/agents/specs/pidgey/` — delete
