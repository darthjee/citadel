# Fix the `auth` integration specs' harness import
Four `auth` integration specs import the shared harness from its old location. Update each import:
`'../../../database/tests/integration/test-data-source.js'` →
`'../../../tests/database/integration/test-data-source.js'`.
The `auth` specs stay where they are; they move in a later sub-issue of #140.

## Files to Change
- `backend/src/auth/tests/integration/auth-cleanup.service.integration-spec.ts`: harness import path
- `backend/src/auth/tests/integration/token-rotation.integration-spec.ts`: harness import path
- `backend/src/auth/tests/integration/organization.service.integration-spec.ts`: harness import path
- `backend/src/auth/tests/integration/session.service.integration-spec.ts`: harness import path
