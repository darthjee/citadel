# Move the files and fix source references

Before moving anything, record the number of suites and tests reported by `yarn test` and `yarn test:integration`, for the comparison in step 4.

Move with `git mv`, keeping the names:

- to `backend/src/auth/session/`: `session.service.ts`, `session-status.service.ts`, `token.service.ts`, `auth-response.ts`;
- to `backend/src/auth/shared/`: `assert-any-field-present.ts`, `dummy-digest.ts`.

Inside the moved files, imports gain one level: `./entities/…` becomes `../entities/…`, `./dto/…` becomes `../dto/…`, and `../core/…` becomes `../../core/…`. The `./token.service.js` imports in `session-status.service.ts` and `auth-response.ts` stay, because the three files move together. `dummy-digest.ts` has no relative import.

In the files that stay, `./<file>.js` becomes `./session/<file>.js` or `./shared/<file>.js`. Do not add `index.ts` files.

## Files to Change
- `backend/src/auth/{session.service,session-status.service,token.service,auth-response}.ts` — moved to `session/`; relative imports updated
- `backend/src/auth/{assert-any-field-present,dummy-digest}.ts` — moved to `shared/`; relative import updated in the first one
- `backend/src/auth/auth.module.ts` — imports of `SessionStatusService`, `SessionService`, `TokenService`
- `backend/src/auth/auth.controller.ts` — imports of `respondWithSession`, `SessionStatusService`
- `backend/src/auth/auth.service.ts` — imports of `compareOrDummy`, `TokenService`
- `backend/src/auth/account.service.ts` — import of `assertAnyFieldPresent`
- `backend/src/auth/admin.service.ts` — imports of `assertAnyFieldPresent`, `TokenService`
- `backend/src/auth/authorization-request.controller.ts` — import of `respondWithSession`
- `backend/src/auth/authorization-request.service.ts` — imports of `compareOrDummy`, `TokenService`
- `backend/src/auth/authorization-request-result.ts` — import of `AuthResult`
- `backend/src/app.module.ts` — two comments citing `auth/auth-response.ts`
- `backend/src/core/access-token-payload.ts` — comment citing `backend/src/auth/token.service.ts`
- `backend/src/core/jwt.guard.ts` — comment citing `auth/token.service.ts`
