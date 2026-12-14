import { loginAs, useTestApp } from '../../support/auth/apps/auth.controller.e2e-test-support.js';
import { activeTokenRowsOf, tokenRowOf } from '../../support/auth/fixtures/token-rows.js';
import { refresh } from '../../support/auth/requests/session-requests.js';

describe('AuthController (e2e)', () => {
  const ctx = useTestApp();

  describe('refresh token rotation', () => {
    it('issues a new token pair and invalidates the old refresh token', async () => {
      const login = await loginAs(ctx.app);
      const oldRefreshToken = login.body.refreshToken;

      const refreshed = await refresh(ctx, oldRefreshToken).expect(201);

      expect(refreshed.body.refreshToken).not.toBe(oldRefreshToken);

      const oldRow = tokenRowOf(ctx, oldRefreshToken);
      const newRow = tokenRowOf(ctx, refreshed.body.refreshToken);

      expect(newRow.sessionUuid).toBe(oldRow.sessionUuid);
      expect(newRow.startedAt).toEqual(oldRow.startedAt);
      expect(newRow.revokedAt).toBeNull();
      expect(oldRow.revokedAt).toEqual(expect.any(Date));
      expect(oldRow.revokedReason).toBe('rotated');
      expect(activeTokenRowsOf(ctx, oldRow.sessionUuid)).toHaveLength(1);

      await refresh(ctx, oldRefreshToken).expect(401);
    });

    it('rejects an expired refresh token', async () => {
      const login = await loginAs(ctx.app);

      // `rows[0]` is the token issued by `register()` in the outer
      // `beforeEach` — the one under test here is the last one created, by
      // this test's own `login` call.
      ctx.refreshTokenRepo.rows[ctx.refreshTokenRepo.rows.length - 1].expiresAt = new Date(Date.now() - 1000);

      await refresh(ctx, login.body.refreshToken).expect(401);
    });
  });
});
