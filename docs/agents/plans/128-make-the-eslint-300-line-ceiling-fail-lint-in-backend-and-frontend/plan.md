# Plan: Make the ESLint 300-line ceiling fail lint in backend and frontend

Issue: [128-make-the-eslint-300-line-ceiling-fail-lint-in-backend-and-frontend.md](../../issues/128-make-the-eslint-300-line-ceiling-fail-lint-in-backend-and-frontend.md)

## Overview

Change the `max-lines` ESLint rule from `warn` to `error` (limit stays 300) in the backend and frontend ESLint configs. A file over 300 lines then fails `yarn lint`, locally and in the CI `backend_checks` and `frontend-checks` jobs. This makes the "ESLint-enforced" ceiling in `AGENTS.md` true. No file is over 300 lines today (#131), so the change needs no file splitting.

## Agents involved

- [backend](backend.md)
- [frontend](frontend.md)

## Shared contracts

None. Each config change stands on its own. Both use the same rule value: `'max-lines': ['error', { max: 300 }]`.
