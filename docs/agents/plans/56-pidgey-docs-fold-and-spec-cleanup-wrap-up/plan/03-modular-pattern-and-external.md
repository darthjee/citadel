# Update modular-pattern.md and external.md
- `docs/agents/architecture/modular-pattern.md`:
  - **Module classification** table: add the Pidgey module to the Always-on examples (`Auth module, Mail module, Pidgey module`).
  - Under **Inter-module communication (hybrid pattern)**, add a short paragraph on self-registering provider modules: an always-on provider module registers itself into a core service in `onModuleInit` (example: `PidgeyModule` calls `MailService.registerMethod`), and the core service never imports the provider. The core service checks at `onApplicationBootstrap` that what it needs was registered. Link to `../modules/pidgey.md`.
- `docs/agents/external.md`: rewrite the Pidgey client guide entry so it no longer says "Not used by Citadel Placeholder yet". Say that the backend's `pidgey` email method (`backend/src/pidgey/`) uses it, and link to `modules/pidgey.md`.

## Files to Change
- `docs/agents/architecture/modular-pattern.md` — Always-on example and the self-registering provider paragraph
- `docs/agents/external.md` — Pidgey entry wording
