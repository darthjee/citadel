# Issue: Make the ESLint 300-line ceiling fail lint in backend and frontend

## Problem

`AGENTS.md` says the 300-line file ceiling is "ESLint-enforced" for backend and frontend, but `max-lines` is set to `warn` in `backend/eslint.config.mjs` (both the JS and TS blocks) and in `frontend/eslint.config.mjs`. The `lint` scripts (`eslint src`, `eslint assets specs`) run without `--max-warnings 0`. A file over 300 lines only produces a warning, and the lint run, including the CI `lint` jobs, still passes.

Neither config has a spec-file override for `max-lines`, so spec files already count toward the ceiling. #131 brought the last oversized spec files under 300 lines, so no file currently breaks the limit.

## Expected Behavior

- A backend or frontend source or spec file over 300 lines makes `lint` fail, locally and in CI.
- Spec files stay subject to the ceiling (no new exemption).
- `AGENTS.md` keeps describing the ceiling as ESLint-enforced, which then matches reality.

## Solution

Change `max-lines` from `warn` to `error` (`{ max: 300 }` unchanged) in:

- `backend/eslint.config.mjs`, JS block and TS block
- `frontend/eslint.config.mjs`

The other `warn` rules (`complexity`, `max-depth`, `no-console`, the jsdoc warnings, `react-hooks/exhaustive-deps`, `jasmine/no-disabled-tests`) are not changed by this issue.

## Benefits

- The documented 300-line ceiling is actually enforced, in line with the proxy (#80).
- A file can no longer grow past the limit unnoticed.
