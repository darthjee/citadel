import request from 'supertest';
import { ErrorCodes } from '../../../src/core/errors/error-codes.js';
import { hashToken } from '../../../src/core/shared/token-hash.js';
import { loginAs, useTestApp } from '../../support/auth/apps/auth.controller.e2e-test-support.js';
import { expectErrorBody } from '../../support/auth/expectations/error-body.js';
import { captureRecoveryToken, resetPassword } from '../../support/auth/requests/recovery-requests.js';

describe('AuthController (e2e)', () => {
  const ctx = useTestApp();

  describe('reset-password flow', () => {
    describe('with a valid token', () => {
      let response: request.Response;

      beforeEach(async () => {
        const token = await captureRecoveryToken(ctx, 'darthjee@example.com');

        response = await resetPassword(ctx.app, token).expect(200);
      });

      it('responds 200 { reset: true }', () => {
        expect(response.body).toEqual({ reset: true });
      });

      it('lets the user log in with the new password', async () => {
        await loginAs(ctx.app, 'darthjee', 'brand-new-password').expect(201);
      });

      it('sets the X-Skip-Cache header', () => {
        expect(response.headers['x-skip-cache']).toBe('true');
      });
    });

    it('revokes the user\'s other refresh tokens on success', async () => {
      const login = await loginAs(ctx.app);
      const token = await captureRecoveryToken(ctx, 'darthjee@example.com');

      await resetPassword(ctx.app, token).expect(200);

      await request(ctx.app.getHttpServer())
        .post('/auth/refresh.json')
        .send({ refreshToken: login.body.refreshToken })
        .expect(401);
    });

    it('revokes active tokens with password_reset, leaving earlier revoked rows\' reasons untouched', async () => {
      const login = await loginAs(ctx.app);
      const refreshed = await request(ctx.app.getHttpServer())
        .post('/auth/refresh.json')
        .send({ refreshToken: login.body.refreshToken })
        .expect(201);
      const token = await captureRecoveryToken(ctx, 'darthjee@example.com');

      await resetPassword(ctx.app, token).expect(200);

      const reasonOf = (refreshToken: string): string | null | undefined =>
        ctx.refreshTokenRepo.rows.find((row) => row.tokenHash === hashToken(refreshToken))?.revokedReason;

      expect(reasonOf(login.body.refreshToken)).toBe('rotated');
      expect(reasonOf(refreshed.body.refreshToken)).toBe('password_reset');
      expect(ctx.refreshTokenRepo.rows.every((row) => row.revokedAt)).toBe(true);
    });

    it('rejects an unknown token with a 400 BAD_REQUEST error body, not 401', async () => {
      const response = await resetPassword(ctx.app, 'not-a-real-token');

      expectErrorBody(response, { status: 400, code: ErrorCodes.BAD_REQUEST, message: 'Invalid or expired token' });
    });

    it('rejects an already-used token', async () => {
      const token = await captureRecoveryToken(ctx, 'darthjee@example.com');

      await resetPassword(ctx.app, token).expect(200);

      await resetPassword(ctx.app, token, 'yet-another-password').expect(400);
    });

    it('rejects an expired token', async () => {
      const token = await captureRecoveryToken(ctx, 'darthjee@example.com');
      ctx.passwordResetTokenRepo.rows[ctx.passwordResetTokenRepo.rows.length - 1].expiresAt = new Date(
        Date.now() - 1000,
      );

      await resetPassword(ctx.app, token).expect(400);
    });

    it('rejects a too-short password with a 400, without touching the token', async () => {
      const token = await captureRecoveryToken(ctx, 'darthjee@example.com');

      await resetPassword(ctx.app, token, 'short').expect(400);

      await resetPassword(ctx.app, token).expect(200);
    });
  });
});
