import request from 'supertest';
import { loginAs, useTestApp } from '../../support/auth/apps/auth.controller.e2e-test-support.js';
import { activeTokenRowsOf, tokenRowOf } from '../../support/auth/fixtures/token-rows.js';
import { logout, refresh } from '../../support/auth/requests/session-requests.js';

describe('AuthController (e2e)', () => {
  const ctx = useTestApp();

  describe('logout', () => {
    it('invalidates the refresh token and clears the access-token cookie', async () => {
      const login = await loginAs(ctx.app);

      const response = await request(ctx.app.getHttpServer())
        .delete('/auth/logoff.json')
        .send({ refreshToken: login.body.refreshToken })
        .expect(204);

      expect(response.headers['set-cookie'][0]).toMatch(/^access_token=;/);

      await refresh(ctx, login.body.refreshToken).expect(401);
    });
  });

  describe('session-wide logout', () => {
    it('ends the session with a stale (rotated) token, leaving the user\'s other sessions active', async () => {
      const first = await loginAs(ctx.app).expect(201);
      const second = await loginAs(ctx.app).expect(201);
      const firstSession = tokenRowOf(ctx, first.body.refreshToken).sessionUuid;
      const secondSession = tokenRowOf(ctx, second.body.refreshToken).sessionUuid;

      const refreshed = await refresh(ctx, first.body.refreshToken);
      expect(refreshed.status).toBe(201);

      await logout(ctx, first.body.refreshToken);

      expect(activeTokenRowsOf(ctx, firstSession)).toHaveLength(0);
      expect(tokenRowOf(ctx, refreshed.body.refreshToken).revokedReason).toBe('logout');
      expect(tokenRowOf(ctx, first.body.refreshToken).revokedReason).toBe('rotated');
      expect(activeTokenRowsOf(ctx, secondSession)).toHaveLength(1);
      expect((await refresh(ctx, second.body.refreshToken)).status).toBe(201);
    });

    it('answers a replayed logout token with 401, without revoking other sessions', async () => {
      const first = await loginAs(ctx.app).expect(201);
      const second = await loginAs(ctx.app).expect(201);
      const secondSession = tokenRowOf(ctx, second.body.refreshToken).sessionUuid;

      await logout(ctx, first.body.refreshToken);

      expect((await refresh(ctx, first.body.refreshToken)).status).toBe(401);
      expect(tokenRowOf(ctx, first.body.refreshToken).revokedReason).toBe('logout');
      expect(activeTokenRowsOf(ctx, secondSession)).toHaveLength(1);
    });

    it('answers a replayed rotated token with 401, revoking every active token with replay_detected', async () => {
      const first = await loginAs(ctx.app).expect(201);
      const second = await loginAs(ctx.app).expect(201);
      const refreshed = await refresh(ctx, first.body.refreshToken);

      expect((await refresh(ctx, first.body.refreshToken)).status).toBe(401);
      expect(tokenRowOf(ctx, first.body.refreshToken).revokedReason).toBe('rotated');
      expect(tokenRowOf(ctx, refreshed.body.refreshToken).revokedReason).toBe('replay_detected');
      expect(tokenRowOf(ctx, second.body.refreshToken).revokedReason).toBe('replay_detected');
    });
  });
});
