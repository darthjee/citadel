# Issue: Split auth.controller.refresh-logout.e2e-spec.ts

## Description

Part of Epic #78 (reduce the size of backend spec files). Blocked by the coverage-baseline, auth-support-extraction and e2e-consolidation sub-issues of #78 (all already merged: #91, #92, #93).

## Problem

`backend/src/auth/tests/auth.controller.refresh-logout.e2e-spec.ts` (9743 bytes today) mixes four concerns in one file: refresh rotation, logout, session-wide logout and a cross-cutting account-state matrix (`by account status`). The account-state matrix is unrelated to refresh/logout cohesion, and the file name no longer describes it.

The earlier sub-issues of #78 already did part of the original scope:

- #92 extracted `refresh()`, `logout()` and `status()` into `auth/tests/support/session-requests.ts`, and the token-row lookups (`tokenRowOf`, `activeTokenRowsOf`) into `auth/tests/support/token-rows.ts`. There is no helper duplication left to remove.
- #93 moved the pure `status.json` contract to `auth.controller.status.e2e-spec.ts` and removed the duplicated `X-Skip-Cache` assertion.
- The file is already under the 12 KB orientation target. This issue is kept for cohesion, not size.

## Expected Behavior

- `auth.controller.refresh-logout.e2e-spec.ts` no longer exists.
- Every test name is preserved verbatim, including the outer `describe('AuthController (e2e)')` wrapper and any intermediate `describe` (e.g. `by account status` > `status check` / `refresh`).
- Replay-detection and revocation assertions keep their exact titles.
- No production source changes. No assertion is deleted or weakened.
- Relative imports use explicit `.js` extensions (NodeNext ESM).
- Size target: no touched `*.e2e-spec.ts` exceeds 12 KB (orientation reviewed in PR, not a build gate).
- If a new support helper is added, it is listed in `docs/agents/architecture/backend.md` (section "Shared auth test modules"). A support module never registers `beforeEach`/`afterEach` at import time.

## Solution

Dissolve the file into three. None of them owns the `status.json` contract.

- `auth.controller.refresh.e2e-spec.ts`: the `refresh token rotation` block (active rotation preserving the session, expired token, reuse of the old token answering 401).
- `auth.controller.logout.e2e-spec.ts`: the `logout` and `session-wide logout` blocks (cookie clearing, single-token revoke, stale-token logout leaving other sessions alive, replayed logout and replayed rotated token).
- `auth.controller.account-state.e2e-spec.ts`: the entire `by account status` block, kept **whole**. The matrix drives `status.json` and `refresh.json` against the same pending/denied/approved fixtures, and cutting it per endpoint destroys the reason it exists. The local `setStatus()` helper moves with it.

Helpers already live in `auth/tests/support/` (`session-requests.ts`, `token-rows.ts`), so the new files import them as the current file does. A helper used by only one new file stays local to it; add a new `support/` module only if more than one new file needs it.

### Pitfalls

- `useTestApp` must be called synchronously inside each file's `describe` body. It returns getters because instances are reassigned in `beforeEach`; read through them, or repos are captured stale.
- `useTestApp` builds a fresh app per test, so splitting does not multiply app boots.

### Verification

Run everything through docker-compose, never on the host:

```
docker-compose run citadel_placeholder_tests yarn coverage
docker-compose run citadel_placeholder_tests yarn lint
```

Prove nothing was lost:

1. **Test names.** Before and after, run `yarn test --json --outputFile=<path>` (through docker-compose) and extract every `fullName` from `testResults[].assertionResults[]`. The sorted lists must be identical.
2. **Coverage.** Compare `coverage/coverage-summary.json` for the source files under test. Lines, branches and functions must not drop below the baseline recorded by #91.

## Benefits

- Each spec file has a single, nameable concern; the account-state matrix is findable by name.
- Smaller files, in line with the goal of Epic #78.
