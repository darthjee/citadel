# Update the layout guard

`backend/tests/test-layout.spec.ts` (moved in step 01) currently derives `SRC_ROOT = resolve(__dirname, '..')` and `TESTS_ROOT = join(SRC_ROOT, 'tests')`, and skips `TESTS_ROOT` while walking `src/`. Update it to the new layout:

- `TESTS_ROOT = __dirname` (`backend/tests`), `SRC_ROOT = resolve(__dirname, '..', 'src')`.
- Walk the whole of `SRC_ROOT` (no skipped dir) and fail on any test file (`*.spec.ts`, `*.e2e-spec.ts`, `*.integration-spec.ts`, `*.test-support.ts`, `*.e2e-test-support.ts`) or any directory named `tests` — this also catches a reintroduced `src/tests/`.
- Error message: `Misplaced test paths under backend/src/: <paths>. Backend tests must live under backend/tests/<module>/.`
- Keep the non-vacuous checks: the walk of `src/` visits known production paths (`app.module.ts`, `auth`, `core`, `core/lazy-module-loader.service.ts`), and `TESTS_ROOT` contains specs.
- Keep (and adapt) the self-test cases that build a temporary tree with `TEST_FILE_NAMES` to prove misplaced files are detected.
- Rename the `it` description to `keeps every backend test under tests/` (or similar) and update the header comment.

## Files to Change

- `backend/tests/test-layout.spec.ts` — roots, walk, messages, descriptions, comments.
