# Backend Plan: Move `mail` backend tests to `backend/src/tests/mail/`

Issue: [142-move-mail-backend-tests-to-backend-src-tests-mail.md](../../issues/142-move-mail-backend-tests-to-backend-src-tests-mail.md)

## Overview
Move all 21 tracked files in `backend/src/mail/tests/` to `backend/src/tests/mail/` with `git mv`, keeping the inner
structure (`support/`, `fixtures/`). The only code edits are path rewrites. The docs that point at the old paths
are updated in the same change.

## Context
- Epic #140 conventions: plain relative imports, no path alias. This is a pure move: no production code change and no helper
  refactor. Shared helpers stay with their owning module. Use `git mv` to keep history.
- #141 already did this for `health` and `pidgey` (commit 62aed1c) and is the reference for style.
- No config change is needed: Jest `testRegex`, `jest.config.mjs` (`!**/tests/**`), `tsconfig.build.json`
  (`src/**/tests/**`) and the production Dockerfile's `find src -type d -name tests` all match `src/tests/**`.
- `support/mail-service.ts` is imported only by the five `mail.service.*.spec.ts` files in this folder.
  Nothing outside `mail` imports anything under `mail/tests/`.

## Implementation Steps

### Step 1 — Move the folder and fix paths
1. Before moving, record the baseline: `docker-compose run --rm citadel_placeholder_tests yarn coverage`. Note the
   suite count, the test count and the totals in `backend/coverage/coverage-summary.json`.
2. `git mv backend/src/mail/tests backend/src/tests/mail`. This moves all 21 tracked files, including
   `fixtures/templates-empty/.gitkeep`. Check the count with `git ls-files backend/src/tests/mail | wc -l` (expect 21).
3. Rewrite the imports of `mail` source in the top-level specs: `'../<file>.js'` becomes `'../../mail/<file>.js'`. This affects
   `mail.config.spec.ts`, `mail.module.spec.ts` (4 imports), `mail.method.spec.ts`, `render-template.spec.ts` (2),
   `mask-address.spec.ts`, `password-recovery.template.spec.ts` (2), `mail.service.send-email.spec.ts` and
   `template-registry.spec.ts`.
4. Rewrite the imports in `support/mail-service.ts`: `'../../<file>.js'` becomes `'../../../mail/<file>.js'` (3 imports).
5. Leave `./support/mail-service.js` imports in the `mail.service.*` specs unchanged.
6. In `password-recovery.template.spec.ts`, change `join(__dirname, '..', 'templates')` to
   `join(__dirname, '..', '..', 'mail', 'templates')`.
7. Leave `template-registry.spec.ts`'s `join(__dirname, 'fixtures', …)` unchanged, because `fixtures/` moved alongside it.
8. Run `grep -rn "from '\.\./" backend/src/tests/mail` and check that every hit resolves to an existing file.

### Step 2 — Update docs
- `docs/agents/modules/mail.md` § Testing: change every `mail/tests/<file>` to `tests/mail/<file>`. In the
  template-registry entry, `tests/fixtures/` becomes `tests/mail/fixtures/`. The stale `mail/tests/mail.service.spec.ts`
  entry (that spec was split) becomes `tests/mail/mail.service.*.spec.ts`; keep its description text.
- `docs/agents/architecture/backend/testing.md:43`: `mail/tests/support/` becomes `tests/mail/support/`.
- Finally, `grep -rn "mail/tests" docs AGENTS.md .claude backend` must return no hits outside
  `docs/agents/issues/` and `docs/agents/plans/`.

## Files to Change
- `backend/src/mail/tests/**` → `backend/src/tests/mail/**`: moved (21 files).
- `backend/src/tests/mail/*.spec.ts`: relative import rewrites, plus the templates `__dirname` path in
  `password-recovery.template.spec.ts`.
- `backend/src/tests/mail/support/mail-service.ts`: relative import rewrites.
- `docs/agents/modules/mail.md`: test path references.
- `docs/agents/architecture/backend/testing.md`: the support folder path.

## CI Checks
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes
- Acceptance: the suite count, test count and `coverage-summary.json` totals must be identical to the baseline from Step 1.1. `yarn lint`
  must pass, and `backend/src/mail/tests/` must no longer exist.
- If the templates path were wrong, the password-recovery spec would fail loudly (the registry would have no
  `password-recovery` key), so a passing suite also confirms the path fix.
- Never run yarn on the host; always run it via docker-compose.
