# Move the specs and rewrite imports

`git mv` each file into its area folder, keeping the filename:

- `backend/tests/auth/device-authorization/` (11): `authorization-request.service.{authorize,create,deny,listOpenForUser,poll}.spec.ts`, `authorization-request-abuse-guard.service.spec.ts`, `authorization-request-transition.spec.ts`, `authorization-request.controller.{abuse-hardening,approver,create,poll}.e2e-spec.ts`.
- `backend/tests/auth/organization/` (9): `organization-invalidation.spec.ts`, `organization-name.dto.spec.ts`, `organization-response.spec.ts`, `organization.service.spec.ts`, `organization.controller.{create,not-found,read,rename}.e2e-spec.ts`, `owner-scoped.e2e-spec.ts`.
- `backend/tests/auth/cleanup/` (3): `auth-cleanup.service.{retention,run,schedule}.spec.ts`.

In each moved file, rewrite the specifiers:

- `'../../src/` → `'../../../src/`
- `'../support/auth/` → `'../../support/auth/`

Then run `docker-compose run --rm citadel_placeholder_tests yarn lint_fix` so `import/order` re-sorts any changed blocks. Change nothing else: no `describe`/`it` text, assertions or fixtures.

## Files to Change

- The 23 specs listed above: moved, with import specifiers rewritten.
