import { NOW, useAuthCleanupHarness } from '../../support/auth/services/auth-cleanup.js';

describe('AuthCleanupService', () => {
  const cleanup = useAuthCleanupHarness();

  describe('run', () => {
    it('returns and logs the deleted-row count per table', async () => {
      const expected = {
        auth_password_recovery_requests: 1,
        auth_password_reset_tokens: 2,
        auth_authorization_requests: 3,
        auth_refresh_tokens: 4,
        auth_account_edit_lockouts: 5,
      };

      await expect(cleanup.service.run(NOW)).resolves.toEqual(expected);
      expect(cleanup.logger.info).toHaveBeenCalledWith('auth cleanup', expected);
    });

    it('counts 0 when the driver reports no affected rows', async () => {
      cleanup.refreshTokens.execute.mockResolvedValue({ raw: {} });

      await expect(cleanup.service.run(NOW)).resolves.toMatchObject({ auth_refresh_tokens: 0 });
    });

    it('defaults `now` to the current time', async () => {
      const before = Date.now();

      await cleanup.service.run();

      const { parameters } = cleanup.authorizationRequests.calls[0];
      expect((parameters.now as Date).getTime()).toBeGreaterThanOrEqual(before);
    });

    it('keeps running the other tables when one delete throws, and logs the failure', async () => {
      cleanup.authorizationRequests.execute.mockRejectedValue(new Error('boom'));

      const counts = await cleanup.service.run(NOW);

      expect(counts).not.toHaveProperty('auth_authorization_requests');
      expect(counts).toMatchObject({ auth_refresh_tokens: 4, auth_account_edit_lockouts: 5 });
      expect(cleanup.logger.error).toHaveBeenCalledWith('auth cleanup table failed', {
        table: 'auth_authorization_requests',
        error: 'boom',
      });
    });

    it('logs a non-Error rejection as a string', async () => {
      cleanup.lockouts.execute.mockRejectedValue('nope');

      await cleanup.service.run(NOW);

      expect(cleanup.logger.error).toHaveBeenCalledWith('auth cleanup table failed', {
        table: 'auth_account_edit_lockouts',
        error: 'nope',
      });
    });
  });
});
