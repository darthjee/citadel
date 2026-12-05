# Issue: Split mail.service.spec.ts and run the final size scan

## Description

Part of Epic #78 (reduce the size of backend spec files). This is the last open sub-issue of #78. #83 through #89 have all merged, and `backend/src/mail/tests/mail.service.spec.ts` is now the only backend spec over the 12 KB ceiling. The issue does two things: it splits that spec, and it runs the final size scan that closes the Epic.

## Problem

`backend/src/mail/tests/mail.service.spec.ts` (17568 bytes, 474 lines) has one outer `describe('MailService')` holding:

- a `describe.each(entryPoints)('$name', …)` matrix shared by `sendEmail` and `sendEmailTemplate`;
- `sendEmail`, `sendEmailTemplate`, `registerMethod` and `onApplicationBootstrap` blocks;
- `overriding to a registered but unconfigured method`, which exercises `sendEmail` only.

About 70 lines of file-level fixtures (`enabledConfig`, `disabledConfig`, `validParams`, `templates`, `templateParams`, `entryPoints`) sit before the first block. Inside the outer `describe` there is a `makeService(config, methodsArg = methods, templatesArg = templates)` builder, a `beforeEach` that rebuilds `deliver`/`methods`/`logger`, and an `afterEach(() => jest.restoreAllMocks())`.

## Expected Behavior

- `mail.service.spec.ts` no longer exists. It is replaced by the five spec files listed below, and each one is under 12 KB.
- Every test name is preserved verbatim.
- Coverage of `mail/mail.service.ts` stays at the baseline recorded in PR #91 (100 / 100 / 100 for lines / branches / functions).
- `docs/agents/architecture/backend.md` lists `mail/tests/support/mail-service.ts`.
- The final size scan has run in this PR. It returns nothing, and that result is recorded in the PR description.

## Solution

### Split

Create `backend/src/mail/tests/support/mail-service.ts` with:

- the configs, `validParams`, `templates`, `templateParams` and `entryPoints`;
- a `buildMailService(config, methods?, templates?)` builder. It returns the service together with fresh `deliver`/`logger` mocks on every call.

Replace the spec with five files, one behaviour each (matching the `authorization-request` split):

- `mail.service.entry-points.spec.ts`: the `describe.each(entryPoints)` matrix. It stays whole because it spans two methods over one fixture set.
- `mail.service.send-email.spec.ts`: the `sendEmail` block plus the `overriding to a registered but unconfigured method` block.
- `mail.service.send-email-template.spec.ts`.
- `mail.service.register-method.spec.ts`.
- `mail.service.on-application-bootstrap.spec.ts`.

Each file keeps the outer `describe('MailService', …)` wrapper, so full test names stay identical. Each file also keeps its own `afterEach(() => jest.restoreAllMocks())`. The support module registers no hooks.

Add the new mail support module to the support-module inventory in `docs/agents/architecture/backend.md`.

### Final size scan

All other sub-issues of #78 have merged, so the scan is part of this PR. It is no longer deferred to the Epic. After the split, run:

```
find backend/src \( -name '*.spec.ts' -o -name '*.e2e-spec.ts' \) -size +12k
```

The command must return nothing, and its result goes in the PR description. If it unexpectedly lists a file, file a follow-up issue for it. Record the sizes of the watch-list files just under the ceiling in the PR description; they need no action: `todo/tests/todo.service.spec.ts` (11396), `auth/tests/account.service.spec.ts` (11320), `core/tests/jwt.guard.spec.ts` (10927), `auth/tests/token.service.spec.ts` (10879).

### Verification

Run everything through docker-compose, never on the host:

```
docker-compose run citadel_placeholder_tests yarn coverage
docker-compose run citadel_placeholder_tests yarn lint
```

Prove nothing was lost:

1. **Test names.** Before and after, run `yarn test --json --outputFile=<path>` (through docker-compose) and extract every `fullName` from `testResults[].assertionResults[]`. The sorted lists must be identical. This issue consolidates no duplicates.
2. **Coverage.** Compare `coverage/coverage-summary.json` for `mail/mail.service.ts` against the PR #91 baseline. Lines, branches and functions must not drop.

### Rules shared by every sub-issue of #78

- No production source changes. No assertion is deleted or weakened.
- A `describe` block moved to its own file keeps every test's full name verbatim, including the outer `describe` it was nested in.
- Relative imports use explicit `.js` extensions (NodeNext ESM). Support modules are no exception.
- A support module never registers `beforeEach`/`afterEach` at import time.
- Size target: no `*.spec.ts` or `*.e2e-spec.ts` touched here exceeds 12 KB. Modules under `tests/support/` are exempt. They are also excluded from coverage by `!**/tests/**` (#83).

## Benefits

- Removes the last spec monolith named by Epic #78. Each mail behaviour can be reviewed and changed without a diff that touches unrelated ones.
- The final scan confirms the Epic's goal on `main`, so #78 can be closed.
