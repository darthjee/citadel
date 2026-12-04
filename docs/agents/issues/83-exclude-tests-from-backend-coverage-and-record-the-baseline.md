# Issue: Exclude tests/ from backend coverage and record the baseline

## Description

Part of Epic #78 (reduce the size of backend spec files). This is the first step, and every other sub-issue of #78 is blocked by it.

Add a single `'!**/tests/**'` exclusion to the backend Jest coverage config, so test helpers stop counting as source. Record the resulting per-file coverage as the baseline that later sub-issues of #78 measure against.

## Problem

`backend/jest.config.mjs` has `rootDir: 'src'`. Its `collectCoverageFrom` is `**/*.(t|j)s` minus `*.spec.ts`, `*.e2e-spec.ts`, `*.integration-spec.ts`, `main.ts`, `app.module.ts`, `mail/mail.module.ts` and `database/**`. It has **no** exclusion for test code under `tests/`. Every support module (`auth/tests/support/in-memory-repo.ts`, `build-auth-test-app.ts`, `repo-mock.test-support.ts`, `console-spies.test-support.ts`, `mail/tests/fixtures`, …) is counted as source in the coverage denominator. CI uploads that report to Codacy.

The later sub-issues of #78 extract more helpers into `tests/support/`. If this is not fixed first, every extraction moves the reported percentage while source coverage stays the same, and the before/after comparison becomes meaningless.

## Expected Behavior

- `collectCoverageFrom` excludes `**/tests/**`; no other exclusion changes.
- `coverage/lcov.info` is still produced (the CI Codacy upload depends on it), and `coverage/coverage-summary.json` is now produced too.
- None of the files listed under Edge cases appears in `coverage-summary.json`.
- Per-file coverage of every production source file is identical before and after. Only the total moves.
- `yarn coverage` and `yarn lint` pass.
- The PR description contains the baseline coverage summary and a note on how the total moved.
- No spec or production file changes.
- `backend.md` mentions the `tests/` exclusion.

## Solution

- Add a single `'!**/tests/**'` entry to `collectCoverageFrom` in `backend/jest.config.mjs`. Every spec, support module, `*.test-support.ts` file and fixture in the backend lives under a `tests/` folder, so one pattern covers them all.
- Keep expressing exclusions through `collectCoverageFrom`. `coveragePathIgnorePatterns` was rejected for consistency with the existing config.
- Add `json-summary` to the coverage reporters **without dropping the defaults**. Set `coverageReporters: ['clover', 'json', 'lcov', 'text', 'json-summary']` explicitly. See Decisions below.
- Add a comment above the new entry explaining it, in the style of the existing comments in `collectCoverageFrom`.
- Add one line to the testing section of `docs/agents/architecture/backend.md`: test code under any `tests/` folder is excluded from coverage.
- Run `yarn coverage` and record the resulting per-file summary as the **baseline** in the PR description. At least include `auth.service.ts`, `admin.service.ts`, `password-reset.service.ts`, `mail.service.ts`, `todo.controller.ts` and the auth/admin controllers. It fixes the denominator; later sub-issues compare their branch against its merge-base under this config.

This lands in its own PR, before any extraction or split. The reported total may move. That is expected and must be noted in the PR description.

### Decisions

| Topic | Decision | Rationale |
| --- | --- | --- |
| Reporter config | Set `coverageReporters` to Jest's defaults plus `json-summary`: `['clover', 'json', 'lcov', 'text', 'json-summary']`. Keep it permanently. | Setting `coverageReporters` **replaces** Jest's default list. `['json-summary']` alone would drop `lcov`, and CI's `Upload coverage to Codacy` step reads `coverage/lcov.info`. That step ends in `|| true`, so the breakage would be silent. Keeping the summary permanently costs nothing, and every later sub-issue of #78 needs it. |
| Exclusion mechanism | One `'!**/tests/**'` entry in `collectCoverageFrom` | Matches how the file already expresses every exclusion. `coveragePathIgnorePatterns` would split exclusions across two keys. |
| Baseline storage | A per-file table in the PR description only. No committed snapshot. | `backend/coverage/` is gitignored, and a committed snapshot goes stale as soon as unrelated PRs land on `main`. The baseline's job is to fix the **denominator**. Later sub-issues of #78 prove "no drop" by comparing their own branch with its merge-base, both measured under this config, not against frozen numbers. |
| Scope | In: `backend/jest.config.mjs` and one line in `backend.md`. Out: moving any test-support file (e.g. `repo-mock.test-support.ts`, which #84 handles), the frontend coverage config, and `jest.integration.config.mjs`, which collects no coverage. | Keeps this PR a pure measurement change, so the coverage delta is attributable to it alone. |

### Edge cases

- **What the pattern removes today.** With `rootDir: 'src'`, 17 `.ts` modules under `tests/` folders stop counting:
  - `auth/tests/*.e2e-test-support.ts` (4 files);
  - `auth/tests/authorization-request.service.test-support.ts` and `auth/tests/repo-mock.test-support.ts`;
  - `auth/tests/support/*` (6 files);
  - `core/tests/console-spies.test-support.ts` and `core/tests/support/route-discovery.ts`;
  - `todo/tests/support/build-todo-test-app.ts` and `todo/tests/support/owner-matrix.ts`;
  - `database/tests/fake-query-runner.ts`.

  `database/tests/integration/*` and `mail/tests/fixtures/*` are already excluded, by `!database/**` and by the `**/*.(t|j)s` include respectively.
- **No test helper lives outside a `tests/` folder.** A scan found no `*spec.ts`, `*test-support*` or fixture file outside one, so the single pattern is complete.
- **Future production folders named `tests`.** The pattern would silently exclude any production code placed in a folder called `tests`. Accepted, because the backend convention reserves `tests/` for test code. The comment on the new entry states this.

### Backward compatibility

- The total reported to Codacy changes once, in this PR. Most support modules are fully exercised, so removing them from the denominator will most likely **lower** the total slightly. The PR description records the total before and after, and states that the change is purely a denominator change.
- Codacy coverage on PRs is informational for this repo (a template project with no production server), so a lower total does not block the merge.
- No test, spec, CI job or script changes. `yarn test`, `yarn coverage` and `yarn test:integration` keep their current commands.

### Testing strategy

Run all commands through docker-compose, never on the host.

1. On `main`, temporarily run `yarn coverage --coverageReporters=json-summary` and keep `coverage/coverage-summary.json` as **before**. This is a CLI override for measurement only; nothing is committed.
2. On the branch, run `yarn coverage` and keep the produced `coverage-summary.json` as **after**. Check that `coverage/lcov.info` was also produced.
3. Compare the two summaries:
   - every key in **after** also exists in **before**, with identical numbers;
   - the only keys missing from **after** are the files listed under Edge cases;
   - `total` differs.
4. The test count is unchanged and `yarn lint` passes.
5. Put the per-file **after** table in the PR description as the baseline: at least `auth.service.ts`, `admin.service.ts`, `password-reset.service.ts`, `mail.service.ts`, `todo.controller.ts` and the auth/admin controllers. Add the before/after totals.

### Performance & security

- **Performance.** Negligible. Jest stops instrumenting about 17 helper modules for coverage, which is a marginal speed-up of `yarn coverage`.
- **Security.** None. This is a test-config-only change: no production code, endpoints or CI secrets are touched.

### Context

- `backend/jest.config.mjs`. Its `testRegex` matches only `*.spec.ts` and `*.e2e-spec.ts`, so support modules are never collected as suites.
- `docs/agents/contributing.md` maps `backend/` to the `backend_tests` and `backend_checks` CI jobs.
- Verify locally with `docker-compose run citadel_placeholder_tests yarn coverage`, never on the host.

### Verification

Run everything through docker-compose, never on the host:

```
docker-compose run citadel_placeholder_tests yarn coverage
docker-compose run citadel_placeholder_tests yarn lint
```

- **Test names.** Before and after, run `yarn test --json --outputFile=<path>` (through docker-compose) and extract every `fullName` from `testResults[].assertionResults[]`. The sorted lists must be identical; this PR touches no spec.
- **Coverage.** Follow the Testing strategy above: per-file numbers for production source files are identical between `main` and the branch, and only the excluded test helpers disappear.

## Benefits

- The coverage number reported to Codacy measures production code only.
- Every later sub-issue of #78 can extract or split test helpers without moving the reported percentage, so "coverage did not drop" becomes a meaningful check.
- `coverage-summary.json` becomes a permanent, machine-readable artifact for before/after comparisons, with the Codacy `lcov` upload preserved.
