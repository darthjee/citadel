import request from 'supertest';
import { useTestApp } from '../../support/auth/apps/auth.controller.e2e-test-support.js';
import { requestRecovery } from '../../support/auth/requests/recovery-requests.js';
import { flushDeferred } from '../../support/auth/services/password-reset-service.js';

describe('AuthController (e2e)', () => {
  const ctx = useTestApp();

  describe('recover flow', () => {
    describe('for an email that matches an account', () => {
      let response: request.Response;

      beforeEach(async () => {
        response = await requestRecovery(ctx.app, 'darthjee@example.com').expect(200);
        await flushDeferred();
      });

      it('responds 200 { sent: true }', () => {
        expect(response.body).toEqual({ sent: true });
      });

      it('sets the X-Skip-Cache header', () => {
        expect(response.headers['x-skip-cache']).toBe('true');
      });
    });

    it('responds 200 { sent: true } for an email that does not match any account', async () => {
      const response = await requestRecovery(ctx.app, 'nobody@example.com').expect(200);

      expect(response.body).toEqual({ sent: true });
    });

    it('creates a password-reset token only when the email matches an account', async () => {
      await requestRecovery(ctx.app, 'nobody@example.com').expect(200);
      await flushDeferred();

      expect(ctx.passwordResetTokenRepo.rows).toHaveLength(0);

      await requestRecovery(ctx.app, 'darthjee@example.com').expect(200);
      await flushDeferred();

      expect(ctx.passwordResetTokenRepo.rows).toHaveLength(1);
    });

    it('still answers 200 { sent: true }, like an unknown email, when the token insert fails', async () => {
      const saveSpy = jest
        .spyOn(ctx.passwordResetTokenRepo, 'save')
        .mockRejectedValue(new Error('insert failed'));

      try {
        const known = await requestRecovery(ctx.app, 'darthjee@example.com').expect(200);
        const unknown = await requestRecovery(ctx.app, 'nobody@example.com').expect(200);
        await flushDeferred();

        expect(known.body).toEqual({ sent: true });
        expect(known.text).toBe(unknown.text);
        expect(saveSpy).toHaveBeenCalledTimes(1);
        expect(ctx.passwordResetTokenRepo.rows).toHaveLength(0);
      } finally {
        saveSpy.mockRestore();
      }
    });
  });
});
