# Backend Plan: Make the ESLint 300-line ceiling fail lint in backend and frontend

Main plan: [plan.md](plan.md)

## Shared contracts

Rule value: `'max-lines': ['error', { max: 300 }]`.

## Implementation Steps

### Step 1 — Make max-lines an error

In `backend/eslint.config.mjs`, change `'max-lines': ['warn', { max: 300 }]` to `'max-lines': ['error', { max: 300 }]` in both places: the `**/*.{js,mjs}` block and the `**/*.ts` block. Leave every other `warn` rule (`complexity`, `max-depth`, `no-console`, the jsdoc warnings) as it is. Do not add a `max-lines` override for spec files: spec files stay subject to the ceiling.

## Files to Change

- `backend/eslint.config.mjs` — `max-lines` from `warn` to `error` in the JS and TS blocks.

## CI Checks

- `backend`: `docker-compose run citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes

- If lint reports a `max-lines` error, a file went over 300 lines after #131. Split that file rather than raising the limit or turning the rule off.
