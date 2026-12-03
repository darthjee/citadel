# Write tooling.md
Create `docs/agents/specs/pidgey/tooling.md`:

- Dependency: `pidgey-client` pinned to exactly `0.1.0` in `backend/package.json`, installed through docker-compose (never on the host); imported only by files under `backend/src/pidgey/`, mirroring `nodemailer` being imported only by `mail.module.ts`.
- Jest: `jest.config.mjs` compiles to CommonJS and transforms only `.ts`, so an ESM-only package fails to load; `core/tests/app.module.spec.ts` imports `AppModule` and would load it. The fix is a `.js` transform for `pidgey-client` plus a `transformIgnorePatterns` exception; the integration config inherits it.
- Node.js floor: 22.12; local base image `darthjee/node:0.2.1` ships 22.21.1; record the CircleCI result from step 01 (and the blocking `infra` issue, if one was opened).
- Required tests: the full unit suite (including `app.module.spec.ts`) passes with the dependency installed.

## Files to Change
- `docs/agents/specs/pidgey/tooling.md` — new.
