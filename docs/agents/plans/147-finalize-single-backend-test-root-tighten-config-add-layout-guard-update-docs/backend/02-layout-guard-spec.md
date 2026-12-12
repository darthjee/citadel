# Add the backend test layout guard spec

Add `backend/src/tests/test-layout.spec.ts`, at the root of `src/tests/` because the guard is not about one module. Like the existing `backend/src/tests/core/*.coverage.spec.ts` checks, it reads only the filesystem: no app bootstrap, no DB.

Behaviour:

- Resolve `SRC_ROOT = resolve(__dirname, '..')` (the spec lives in `src/tests/`) and `TESTS_ROOT = join(SRC_ROOT, 'tests')`.
- Walk `SRC_ROOT` recursively with `readdirSync(dir, { withFileTypes: true })`, without descending into `TESTS_ROOT`. Skip `node_modules`-style entries if needed, though `src` has none.
- Collect **misplaced test directories**: any directory named `tests` whose path is not `TESTS_ROOT`.
- Collect **misplaced test files**: any file outside `TESTS_ROOT` whose name matches `/\.(spec|e2e-spec|integration-spec)\.ts$/` or `/\.(e2e-)?test-support\.ts$/`. The second pattern covers both `*.test-support.ts` and `*.e2e-test-support.ts`.
- Put the walker in a small pure function, e.g. `findMisplacedTestPaths(srcRoot, testsRoot): string[]`, returning paths relative to `srcRoot`. It can live in the spec file, or in `src/tests/support/test-layout.ts` if that keeps the spec under the 300-line limit. Fixture tests can then run it against a temp directory.

Tests:

1. **Real tree is clean:** `findMisplacedTestPaths(SRC_ROOT, TESTS_ROOT)` is `[]`. On failure, the error lists the offending paths and says that backend tests must live under `backend/src/tests/<module>/`.
2. **Not vacuous:** the walk visits at least one known production file (e.g. `app.module.ts`, or that `auth` / `core` directories are seen), and `TESTS_ROOT` exists and holds `*.spec.ts` files. A broken walk then can't pass.
3. **Fixture tests:** build a temp tree under `os.tmpdir()` with `mkdtempSync`, and clean it up in `afterEach`. Check that the guard flags:
   - a `tests/` dir inside a module (`foo/tests/`)
   - a `foo/bar.spec.ts`, `foo/bar.e2e-spec.ts`, `foo/bar.integration-spec.ts`, `foo/bar.test-support.ts` and `foo/bar.e2e-test-support.ts` outside the root

   Also check that it does **not** flag the same files under `<tmp>/tests/foo/`, or ordinary source files (`foo/foo.service.ts`, `foo/testing-utils.ts`).

These fixture tests cover the acceptance criterion "fails if a spec is temporarily placed in a module folder". Also try it once by hand while implementing.

Optional tidy-up: the comment in `backend/src/tests/core/support/route-discovery.ts` says controllers are found "skipping `tests/` folders", and the code skips any entry named `tests`. Leaving it as is still works, because the only `tests` folder is the root. Don't change the behaviour.

## Files to Change
- `backend/src/tests/test-layout.spec.ts` (new): layout guard spec plus fixture tests.
- `backend/src/tests/support/test-layout.ts` (new, optional): the `findMisplacedTestPaths` walker, if split out of the spec.
