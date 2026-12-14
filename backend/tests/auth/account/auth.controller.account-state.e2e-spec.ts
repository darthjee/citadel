import request from 'supertest';
import { UserStatus } from '../../../src/auth/entities/user.entity.js';
import { loginAs, useTestApp } from '../../support/auth/apps/auth.controller.e2e-test-support.js';
import { tokenRowOf } from '../../support/auth/fixtures/token-rows.js';
import { refresh, status } from '../../support/auth/requests/session-requests.js';

describe('AuthController (e2e)', () => {
  const ctx = useTestApp();

  describe('by account status', () => {
    function setStatus(status: UserStatus): void {
      ctx.userRepo.rows[0].status = status;
    }

    describe('status check', () => {
      it('answers a pending user with the pending answer, keeping the session', async () => {
        const login = await loginAs(ctx.app).expect(201);
        setStatus(UserStatus.PENDING);

        const response = await status(ctx, login.body.refreshToken);

        expect(response.body).toEqual({ loggedIn: false, isAdmin: false, status: 'pending' });
        expect(response.body).not.toHaveProperty('userId');
        expect(tokenRowOf(ctx, login.body.refreshToken).revokedAt).toBeNull();
      });

      it('answers loggedIn: true once the pending user is approved, with the same token', async () => {
        const login = await loginAs(ctx.app).expect(201);
        setStatus(UserStatus.PENDING);
        await status(ctx, login.body.refreshToken);
        setStatus(UserStatus.APPROVED);

        const response = await status(ctx, login.body.refreshToken);

        expect(response.body).toEqual({ loggedIn: true, isAdmin: false, userId: login.body.user.id });
      });

      it('answers a denied user with the anonymous answer byte-for-byte, revoking the token with admin_denied', async () => {
        const login = await loginAs(ctx.app).expect(201);
        const other = await loginAs(ctx.app).expect(201);
        setStatus(UserStatus.DENIED);

        const denied = await status(ctx, login.body.refreshToken);
        const unknown = await status(ctx, 'not-a-real-token');

        expect(denied.text).toBe(unknown.text);
        expect(denied.body).toEqual({ loggedIn: false, isAdmin: false });
        expect(tokenRowOf(ctx, login.body.refreshToken).revokedReason).toBe('admin_denied');
        expect(tokenRowOf(ctx, other.body.refreshToken).revokedAt).toBeNull();
      });

      it('carries the status key only for a pending user', async () => {
        const login = await loginAs(ctx.app).expect(201);

        expect((await status(ctx, login.body.refreshToken)).body).not.toHaveProperty('status');
        expect((await status(ctx, 'not-a-real-token')).body).not.toHaveProperty('status');
      });

      it('answers a pending user whose token expired anonymously, then pending after a new login', async () => {
        const login = await loginAs(ctx.app).expect(201);
        setStatus(UserStatus.PENDING);
        tokenRowOf(ctx, login.body.refreshToken).expiresAt = new Date(Date.now() - 1000);

        expect((await status(ctx, login.body.refreshToken)).body).toEqual({ loggedIn: false, isAdmin: false });

        const again = await loginAs(ctx.app).expect(201);

        expect((await status(ctx, again.body.refreshToken)).body).toEqual({
          loggedIn: false,
          isAdmin: false,
          status: 'pending',
        });
      });
    });

    describe('refresh', () => {
      it('rotates a pending user token, copying the session', async () => {
        const login = await loginAs(ctx.app).expect(201);
        setStatus(UserStatus.PENDING);

        const refreshed = await refresh(ctx, login.body.refreshToken).expect(201);

        expect(tokenRowOf(ctx, login.body.refreshToken).revokedReason).toBe('rotated');
        expect(tokenRowOf(ctx, refreshed.body.refreshToken).sessionUuid)
          .toBe(tokenRowOf(ctx, login.body.refreshToken).sessionUuid);
      });

      it('answers a denied user active token with 401, revoking only it with admin_denied', async () => {
        const login = await loginAs(ctx.app).expect(201);
        const other = await loginAs(ctx.app).expect(201);
        setStatus(UserStatus.DENIED);

        const response = await refresh(ctx, login.body.refreshToken);

        expect(response.status).toBe(401);
        expect(response.body.error).toEqual({ code: 'UNAUTHORIZED', message: 'Invalid or expired refresh token' });
        expect(tokenRowOf(ctx, login.body.refreshToken).revokedReason).toBe('admin_denied');
        expect(tokenRowOf(ctx, other.body.refreshToken).revokedAt).toBeNull();
      });

      it('answers an admin_denied token presented again with 401, without replay detection', async () => {
        const login = await loginAs(ctx.app).expect(201);
        const other = await loginAs(ctx.app).expect(201);
        setStatus(UserStatus.DENIED);
        await refresh(ctx, login.body.refreshToken).expect(401);

        await refresh(ctx, login.body.refreshToken).expect(401);

        expect(tokenRowOf(ctx, login.body.refreshToken).revokedReason).toBe('admin_denied');
        expect(tokenRowOf(ctx, other.body.refreshToken).revokedAt).toBeNull();
      });

      it('rejects a token minted right before a deny (race), and its access token fails the gate', async () => {
        const login = await loginAs(ctx.app).expect(201);
        const cookie = login.headers['set-cookie'][0].split(';')[0];
        setStatus(UserStatus.DENIED);

        await refresh(ctx, login.body.refreshToken).expect(401);

        expect(tokenRowOf(ctx, login.body.refreshToken).revokedReason).toBe('admin_denied');
        await request(ctx.app.getHttpServer()).get('/protected').set('Cookie', [cookie]).expect(401);
      });
    });
  });
});
