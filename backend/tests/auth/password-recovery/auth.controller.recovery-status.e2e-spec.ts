import { EventEmitter2 } from '@nestjs/event-emitter';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { UserStatus } from '../../../src/auth/entities/user.entity.js';
import { ErrorCodes } from '../../../src/core/errors/error-codes.js';
import { useTestApp } from '../../support/auth/apps/auth.controller.e2e-test-support.js';
import { expectErrorBody } from '../../support/auth/expectations/error-body.js';
import {
  captureRecoveryToken,
  requestRecovery,
  resetPassword,
  setUserStatus,
} from '../../support/auth/requests/recovery-requests.js';
import { flushDeferred } from '../../support/auth/services/password-reset-service.js';

describe('AuthController (e2e)', () => {
  const ctx = useTestApp();

  describe('by account status', () => {
    function recover(email: string): request.Test {
      return requestRecovery(ctx.app, email).expect(200);
    }

    it('answers recover.json identically for a denied, an unknown, a pending and an approved email', async () => {
      const approved = await recover('darthjee@example.com');
      setUserStatus(ctx, UserStatus.PENDING);
      const pending = await recover('darthjee@example.com');
      setUserStatus(ctx, UserStatus.DENIED);
      const denied = await recover('darthjee@example.com');
      const unknown = await recover('nobody@example.com');
      await flushDeferred();

      expect(denied.text).toBe(unknown.text);
      expect(denied.text).toBe(approved.text);
      expect(denied.text).toBe(pending.text);
      expect(denied.body).toEqual({ sent: true });
    });

    it('creates no token and fires no event for a denied email', async () => {
      setUserStatus(ctx, UserStatus.DENIED);
      const listener = jest.fn();
      ctx.app.get(EventEmitter2).on('password-recovery.requested', listener);

      await recover('darthjee@example.com');
      await flushDeferred();

      expect(ctx.passwordResetTokenRepo.rows).toHaveLength(0);
      expect(listener).not.toHaveBeenCalled();
    });

    it("rejects a denied user's valid token like an unknown one, before hashing, leaving it unused", async () => {
      const token = await captureRecoveryToken(ctx);
      const digestBefore = ctx.userRepo.rows[0].passwordDigest;
      setUserStatus(ctx, UserStatus.DENIED);
      const hashSpy = jest.spyOn(bcrypt, 'hash');

      try {
        const denied = await resetPassword(ctx.app, token);
        const unknown = await resetPassword(ctx.app, 'not-a-real-token');

        expectErrorBody(denied, { status: 400, code: ErrorCodes.BAD_REQUEST, message: 'Invalid or expired token' });
        expect(denied.body.error).toEqual(unknown.body.error);
        expect(hashSpy).not.toHaveBeenCalled();
      } finally {
        hashSpy.mockRestore();
      }

      expect(ctx.userRepo.rows[0].passwordDigest).toBe(digestBefore);
      expect(ctx.passwordResetTokenRepo.rows[0].usedAt).toBeNull();
    });

    it('lets a pending user reset the password, staying pending', async () => {
      setUserStatus(ctx, UserStatus.PENDING);
      const token = await captureRecoveryToken(ctx);
      const digestBefore = ctx.userRepo.rows[0].passwordDigest;

      await resetPassword(ctx.app, token).expect(200, { reset: true });

      expect(ctx.userRepo.rows[0].passwordDigest).not.toBe(digestBefore);
      expect(ctx.userRepo.rows[0].status).toBe(UserStatus.PENDING);
    });
  });
});
