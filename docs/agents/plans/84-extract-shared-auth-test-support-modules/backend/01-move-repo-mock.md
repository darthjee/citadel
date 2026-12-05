# Move the repository mock into support/

Move `backend/src/auth/tests/repo-mock.test-support.ts` to `backend/src/auth/tests/support/repo.ts` (use `git mv` to keep history), then add `find: jest.Mock` to `RepoMock<T>` and `find: jest.fn()` to `repoMock()`. Keep the existing behaviour: `create` echoes its input, and `save` resolves `{ id: 1, ...entity }`. Update the JSDoc to list `find`.

In the same commit, update the four importers to `./support/repo.js`: `token.service.spec.ts`, `session-status.service.spec.ts`, `password-reset.service.spec.ts` and `auth.service.spec.ts`. Leave no re-export shim at the old path.

In `admin.service.spec.ts`, delete the local `type UserRepoMock` and `function userRepoMock()`. Declare `userRepository: RepoMock<User>` and build it with `repoMock<User>()`. Its surface is a superset of the old one (`find`/`findOneBy`/`update`), so every existing stub keeps working. If this file is fully rewired in step 03, this change can land there instead, but it must not be left behind.

## Files to Change
- `backend/src/auth/tests/repo-mock.test-support.ts` → `backend/src/auth/tests/support/repo.ts` — move, and add `find`
- `backend/src/auth/tests/token.service.spec.ts` — import path
- `backend/src/auth/tests/session-status.service.spec.ts` — import path
- `backend/src/auth/tests/password-reset.service.spec.ts` — import path
- `backend/src/auth/tests/auth.service.spec.ts` — import path
- `backend/src/auth/tests/admin.service.spec.ts` — drop the local mock and use `repoMock<User>()`
