# Update .codacy.yml

`.codacy.yml` excludes `backend/src/core/logging.module.ts` by exact path under three ESLint tool keys, because `@typescript-eslint/no-extraneous-class` flags the empty class of a Nest module. Change all three entries to `backend/src/core/logging/logging.module.ts`. A missed entry brings the false positive back. Leave the comments and the other entries as they are.

This is a root-level file outside the `backend` agent's scope: the architect makes this change, in the same pull request.

## Files to Change

- `.codacy.yml` — the three `logging.module.ts` entries
