# Mail pointer and doc indexes
Make the new page findable from every place that lists the modules.

- `docs/agents/modules/mail.md`, **Send methods** section: add a bullet for **`pidgey`** after the `native` bullet. One or two lines saying it is registered by the `pidgey` module and linking to `pidgey.md`. Do not fold in more of the spec (that is #56).
- `docs/agents/index.md`: add `  - [Pidgey](modules/pidgey.md)` under Modules, right after Mail.
- `docs/agents/summary.md`:
  - add `modules/pidgey.md` to the "one file per module" list (line ~17);
  - add a short **[Pidgey](modules/pidgey.md)** bullet after the Mail bullet: a second `EmailMethod` for the mail module, an HTTP client to the Pidgey service, selected with `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`, configured with `CITADEL_PLACEHOLDER_PIDGEY_*`.
- `docs/agents/folder-structure.md`:
  - add a `src/pidgey/` row after `src/mail/`: "Pidgey module: registers the `pidgey` email method with the mail module; no routes/entities. See `docs/agents/modules/pidgey.md`";
  - update the `modules/` row, which still says "`auth.md` today", so it reflects the current pages, Pidgey included;
  - update the `backend/` row, which mentions only the Auth and Mail modules, if that reads naturally.

## Files to Change
- `docs/agents/modules/mail.md`: a `pidgey` bullet under Send methods.
- `docs/agents/index.md`: Modules entry.
- `docs/agents/summary.md`: module list and Pidgey bullet.
- `docs/agents/folder-structure.md`: `src/pidgey/` row and `modules/` row.
