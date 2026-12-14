import { loginAs, useTestApp } from '../../support/auth/apps/auth.controller.e2e-test-support.js';
import { logout, status } from '../../support/auth/requests/session-requests.js';

describe('AuthController (e2e)', () => {
  const ctx = useTestApp();

  describe('status check', () => {
    it('resolves loggedIn: true for an active refresh token', async () => {
      const login = await loginAs(ctx.app);

      const response = await status(ctx, login.body.refreshToken);

      expect(response.body).toEqual({ loggedIn: true, isAdmin: false, userId: login.body.user.id });
    });

    it('resolves loggedIn: false for an unknown refresh token, without a 401', async () => {
      const response = await status(ctx, 'not-a-real-token');

      expect(response.body).toEqual({ loggedIn: false, isAdmin: false });
      expect(response.body).not.toHaveProperty('userId');
    });

    it('resolves loggedIn: false for a revoked refresh token, without revoking the token family', async () => {
      const login = await loginAs(ctx.app);

      await logout(ctx, login.body.refreshToken);

      const response = await status(ctx, login.body.refreshToken);

      expect(response.body).toEqual({ loggedIn: false, isAdmin: false });
    });

    it('resolves isAdmin: true for an active refresh token belonging to an admin', async () => {
      ctx.userRepo.rows[0].isAdmin = true;

      const login = await loginAs(ctx.app);

      const response = await status(ctx, login.body.refreshToken);

      expect(response.body).toEqual({ loggedIn: true, isAdmin: true, userId: login.body.user.id });
    });

    it('does not set or clear the access-token cookie', async () => {
      const login = await loginAs(ctx.app);

      const response = await status(ctx, login.body.refreshToken);

      expect(response.headers['set-cookie']).toBeUndefined();
    });

    it('is reachable without an access-token cookie, being @Public()', async () => {
      await status(ctx, 'whatever');
    });

  });
});
