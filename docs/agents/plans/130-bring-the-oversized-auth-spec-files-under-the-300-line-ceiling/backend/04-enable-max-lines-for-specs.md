# Enable max-lines for backend spec files

In `backend/eslint.config.mjs`, the block matching `**/*.spec.ts`, `**/*.e2e-spec.ts` and
`**/*.integration-spec.ts` currently has:

```js
rules: {
  // Test doubles/fixtures legitimately grow past the source file limit.
  'max-lines': 'off',
},
```

Remove that `max-lines` override and its comment, so specs inherit
`'max-lines': ['warn', { max: 300 }]` from the source-file config. Keep the block's
`languageOptions.globals` (`globals.jest`). If the `rules` object ends up empty, drop it.

Check that the source-file `max-lines` rule actually applies to spec files: the earlier config
blocks' `files` globs must match `src/**/*.spec.ts`. If they don't, set
`'max-lines': ['warn', { max: 300 }]` explicitly in the spec block instead of only removing the `off`.

Then run `docker-compose run citadel_placeholder_tests yarn lint` and confirm there is no
`max-lines` warning. Steps 01-03 should leave every spec below 300 lines, and no other backend spec
is over 300 today.

If you find a matching override in `docs/agents` (e.g. a note that specs are exempt from the
ceiling), update it. `AGENTS.md` already states the ceiling as ESLint-enforced for the backend.

## Files to Change
- `backend/eslint.config.mjs`: remove the `'max-lines': 'off'` override for spec files.
