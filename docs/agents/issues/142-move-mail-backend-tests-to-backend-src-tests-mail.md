# Issue: Move `mail` backend tests to `backend/src/tests/mail/`

## Description

Part of epic #140: every backend test moves from `backend/src/<module>/tests/` to a single root,
`backend/src/tests/<module>/`, keeping each folder's inner structure
(e.g. `backend/src/auth/tests/support/x.ts` → `backend/src/tests/auth/support/x.ts`).

The current config already accepts both layouts (Jest `testRegex` is location-agnostic;
`!**/tests/**` in `jest.config.mjs`, `src/**/tests/**` in `tsconfig.build.json` and the production
Dockerfile `find src -type d -name tests` all match `src/tests/**` too), so this change needs **no
config change** and must pass CI on its own.

Conventions (decided in #140):
- Plain relative imports, no path alias.
- Pure move: no production code change, no refactor of test helpers. Shared helpers stay with their
  owning module.
- Use `git mv` so history is kept.

## Problem

`backend/src/mail/tests/` is still in the old per-module test layout, while epic #140 moves every backend test to `backend/src/tests/<module>/` (health and pidgey already moved in #141).

## Expected Behavior

- The old `backend/src/<module>/tests/` folder(s) listed above no longer exist.
- `yarn test` / `yarn coverage` (via docker-compose): same number of test suites and tests as
  before the move, and `coverage/coverage-summary.json` totals unchanged.
- `yarn lint` passes.
- Docs/agent instructions that point at the moved paths are updated.

### Testing strategy

Run everything via docker-compose. Before the move, record the suite count, test count and
`coverage/coverage-summary.json` totals from `yarn coverage`. After the move, those numbers must
match exactly, and `yarn lint` must pass. `password-recovery.template.spec.ts` must still pass:
it fails loudly if the templates path is wrong, because the registry would come back empty.

## Solution

Move `backend/src/mail/tests/` → `backend/src/tests/mail/` (~21 files, including `fixtures/`).

Move all 21 tracked files with a single `git mv backend/src/mail/tests backend/src/tests/mail`
(this includes `support/`, `fixtures/` and `fixtures/templates-empty/.gitkeep`).

Watch for the paths built from `__dirname`:
- `password-recovery.template.spec.ts`: `join(__dirname, '..', 'templates')` becomes
  `join(__dirname, '..', '..', 'mail', 'templates')`, so it still points at the real
  `backend/src/mail/templates`.
- `template-registry.spec.ts`: `join(__dirname, 'fixtures', …)` needs no change, because
  `fixtures/` moves alongside it.

Rewrite relative imports into `mail` source (`'../mail.x.js'` → `'../../mail/mail.x.js'`).
Imports of `./support/mail-service.js` stay as they are: the helper moves with the specs, and
nothing outside `mail` imports it.

### Scope boundaries

In scope:
- The `git mv` above, the `__dirname` fix and the relative import rewrites.
- Doc path updates (see below).

Out of scope:
- Any production code change, helper refactor, or spec split or merge.
- Moving other modules' tests. `auth/tests/` and `core/tests/` import `mail` source,
  but they are not touched here: their imports point at `mail/*.ts`, which does not move.

### Docs to update

Follow the style used in #141 (`docs/agents/modules/pidgey.md`): rewrite paths in place.
- `docs/agents/modules/mail.md` (§ Testing): every `mail/tests/<file>` becomes
  `tests/mail/<file>`. The template-registry entry's `tests/fixtures/` becomes `tests/mail/fixtures/`.
  The old `mail/tests/mail.service.spec.ts` entry is already out of date (that spec was split), so
  repoint it at `tests/mail/mail.service.*.spec.ts` (the five split specs) and keep its description.
  This is a doc-accuracy fix only, not a code change.
- `docs/agents/architecture/backend/testing.md:43`: `mail/tests/support/` becomes `tests/mail/support/`.
- Before finishing, run `grep -rn "mail/tests" docs AGENTS.md .claude backend`. It must return no
  hits outside historical issue and plan files.

### Alternatives considered

- Keep the template path through `__dirname` (chosen) or resolve it from `process.cwd()`.
  `__dirname` matches the existing pattern and does not depend on where Jest is started from.
- Moving `support/mail-service.ts` to a cross-module shared folder was rejected: #140 decided that
  shared helpers stay with their owning module.

### Backward compatibility, performance & security

Not applicable: this is a test-only move with no runtime, API or build-output change. The
production Dockerfile's `find src -type d -name tests` pruning still matches `src/tests/`.

## Benefits

The `mail` module joins the single `backend/src/tests/` test root, which moves epic #140 forward with no runtime or config change.
