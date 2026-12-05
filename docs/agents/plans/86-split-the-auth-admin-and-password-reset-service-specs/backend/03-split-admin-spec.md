# Split the admin service spec
Split `admin.service.spec.ts` into six files, each opening with `describe('AdminService', …)` and building the service in its own `beforeEach` with `buildAdminService()`:

- `admin.service.search-users.spec.ts` (`searchUsers`)
- `admin.service.approve-user.spec.ts` (`approveUser`)
- `admin.service.deny-user.spec.ts` (`denyUser`)
- `admin.service.generate-recovery-link.spec.ts` (`generateRecoveryLink`)
- `admin.service.send-recovery-email.spec.ts` (`sendRecoveryEmail`)
- `admin.service.edit-user.spec.ts` (`editUser`)

The concurrent-deny test in the `editUser` block uses a real `UserUpdateService`: build it through `buildAdminService({ userUpdateService })`. Import only the fixtures and matchers each file uses. Delete `admin.service.spec.ts`.

## Files to Change
- `backend/src/auth/tests/admin.service.{search-users,approve-user,deny-user,generate-recovery-link,send-recovery-email,edit-user}.spec.ts` — new
- `backend/src/auth/tests/admin.service.spec.ts` — deleted
