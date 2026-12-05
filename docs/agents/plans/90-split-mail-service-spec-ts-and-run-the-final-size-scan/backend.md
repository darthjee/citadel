# Backend Plan: Split mail.service.spec.ts and run the final size scan

Main plan: [plan.md](plan.md)

## Overview
Replace the 474-line `mail.service.spec.ts` with five specs, one behaviour each, sharing fixtures and a builder from `mail/tests/support/mail-service.ts`. Then prove no test name or coverage was lost, and run the Epic #78 final size scan. No production source changes.

## Context
- The spec has one outer `describe('MailService')` holding: the `describe.each(entryPoints)('$name', …)` matrix (lines ~96–235), `sendEmail` (~236–339), `sendEmailTemplate` (~340–404), `registerMethod` (~405–433), `onApplicationBootstrap` (~434–452) and `overriding to a registered but unconfigured method` (~453–473).
- File-level fixtures: `enabledConfig`, `disabledConfig`, `validParams`, `templates`, `templateParams`, the `EntryPoint` type and `entryPoints`. Inside the outer describe: `deliver`/`methods`/`logger` lets rebuilt in a `beforeEach`, `makeService(config, methodsArg = methods, templatesArg = templates)`, and `afterEach(() => jest.restoreAllMocks())`.
- Coverage baseline (PR #91): `mail/mail.service.ts` 100 / 100 / 100 (lines / branches / functions). `'!**/tests/**'` already keeps support modules out of coverage.
- Every other #78 sub-issue (#83–#89) has merged, so the final size scan runs in this PR.

## Steps

- [01 — Capture the baseline test names](backend/01-capture-baseline-test-names.md)
- [02 — Create the mail-service support module](backend/02-create-mail-service-support-module.md)
- [03 — Split the spec into five files](backend/03-split-the-spec.md)
- [04 — Document the support module](backend/04-document-support-module.md)
- [05 — Verify and run the final size scan](backend/05-verify-and-run-final-size-scan.md)

## CI Checks
- `backend`: `docker-compose run citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes
- Never run `yarn` on the host. Use docker-compose for everything.
- Relative imports need explicit `.js` extensions, the support module included.
- The support module registers no jest hooks at import time.
- No assertion may be deleted or weakened, and no duplicates are consolidated, so the before/after name lists must be identical.
