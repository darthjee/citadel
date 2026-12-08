# Frontend Plan: Make the ESLint 300-line ceiling fail lint in backend and frontend

Main plan: [plan.md](plan.md)

## Shared contracts

Rule value: `'max-lines': ['error', { max: 300 }]`.

## Implementation Steps

### Step 1 — Make max-lines an error

In `frontend/eslint.config.mjs`, change `'max-lines': ['warn', { max: 300 }]` to `'max-lines': ['error', { max: 300 }]` in the `**/*.{js,jsx,mjs}` block. Leave every other `warn` rule (`complexity`, `max-depth`, `no-console`, `react-hooks/exhaustive-deps`, `jasmine/no-disabled-tests`) as it is. Do not add a `max-lines` override for `specs/**`: spec files stay subject to the ceiling.

## Files to Change

- `frontend/eslint.config.mjs` — `max-lines` from `warn` to `error`.

## CI Checks

- `frontend`: `docker-compose run citadel_placeholder_fe yarn lint` (CI job: `frontend-checks`)

## Notes

- If lint reports a `max-lines` error, a file went over 300 lines after #131. Split that file rather than raising the limit or turning the rule off.
