# Remove the remaining bare `#N` mentions

- `docs/agents/architecture/backend.md` (~lines 362-364): the sentence "The "> 0 owner-scoped routes" assertions return with the first owner-scoped controller (#31)." is out of date. `backend/src/core/tests/owner-scoped.coverage.spec.ts` already has `discovers owner-scoped routes (> 0)`, and `cache-invalidation.coverage.spec.ts` has `discovers write routes, both owner-scoped and plain (> 0)`. Replace it with a statement of the current behavior: each coverage spec also asserts it discovers at least one matching route, so an empty discovery fails instead of passing vacuously.
- `docs/agents/modules/todo.md` (~line 5): replace "the owner-context mechanism (#26–#30)" with "the [owner-context](../architecture/owner-context.md) mechanism".
- `.claude/agents/backend.md` (~lines 55-60): in the `nest-cli.json`/`tsconfig.build.json` note, replace "(this broke `nest start --watch` once; see the `tsconfig.json` history around issue #24 for the fix, which was to drop `incremental: true`)" with a present-tense statement, e.g. "(this can break `nest start --watch`, which is why `tsconfig.json` does not set `incremental: true`)". First check that `backend/tsconfig.json` really doesn't set `incremental`.
- `.claude/agents/frontend.md` (~line 130): drop "(#227–#230)" from "Older helpers/clients are still static classes and are being migrated (#227–#230);".

## Files to Change
- `docs/agents/architecture/backend.md` — replace the out-of-date #31 sentence.
- `docs/agents/modules/todo.md` — replace #26–#30 with a link.
- `.claude/agents/backend.md` — replace the issue #24 history pointer with a present-tense statement.
- `.claude/agents/frontend.md` — drop the #227–#230 parenthetical.
