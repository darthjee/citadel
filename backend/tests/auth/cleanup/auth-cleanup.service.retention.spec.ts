import { ago, DAY_MS, NOW, retentions, useAuthCleanupHarness, WEEK_MS } from '../../support/auth/services/auth-cleanup.js';

describe('AuthCleanupService', () => {
  const cleanup = useAuthCleanupHarness();

  describe('auth_password_recovery_requests', () => {
    it('deletes rows created before the default 7-day retention', async () => {
      await cleanup.service.run(NOW);

      expect(cleanup.recoveryRequests.calls).toEqual([
        { condition: 'created_at < :cutoff', parameters: { cutoff: ago(WEEK_MS) } },
      ]);
    });

    it('uses the configured retention', async () => {
      cleanup.config.CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS = String(DAY_MS);

      await cleanup.service.run(NOW);

      expect(cleanup.recoveryRequests.calls[0].parameters).toEqual({ cutoff: ago(DAY_MS) });
    });

    it('lets a rate-limit window larger than the retention win', async () => {
      cleanup.config.CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS = '1000';
      cleanup.config.CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_WINDOW_MS = String(2 * DAY_MS);

      await cleanup.service.run(NOW);

      expect(cleanup.recoveryRequests.calls[0].parameters).toEqual({ cutoff: ago(2 * DAY_MS) });
    });

    it('falls back to the default window (15 minutes) when it is unset', async () => {
      cleanup.config.CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS = '1000';

      await cleanup.service.run(NOW);

      expect(cleanup.recoveryRequests.calls[0].parameters).toEqual({ cutoff: ago(900000) });
    });

    it('falls back to the default retention when the env var is non-numeric', async () => {
      cleanup.config.CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS = 'abc';

      await cleanup.service.run(NOW);

      expect(cleanup.recoveryRequests.calls[0].parameters).toEqual({ cutoff: ago(WEEK_MS) });
    });
  });

  describe('auth_password_reset_tokens', () => {
    it('deletes rows expired or used before the default 7-day retention', async () => {
      await cleanup.service.run(NOW);

      expect(cleanup.resetTokens.calls).toEqual([
        { condition: '(expires_at < :cutoff OR used_at < :cutoff)', parameters: { cutoff: ago(WEEK_MS) } },
      ]);
    });

    it('uses the configured retention, or the default when non-numeric', async () => {
      cleanup.config.CITADEL_PLACEHOLDER_PASSWORD_RESET_TOKEN_RETENTION_MS = String(DAY_MS);
      await cleanup.service.run(NOW);
      cleanup.config.CITADEL_PLACEHOLDER_PASSWORD_RESET_TOKEN_RETENTION_MS = 'x';
      await cleanup.service.run(NOW);

      expect(cleanup.resetTokens.calls.map(({ parameters }) => parameters)).toEqual([
        { cutoff: ago(DAY_MS) },
        { cutoff: ago(WEEK_MS) },
      ]);
    });
  });

  describe('auth_authorization_requests', () => {
    it('deletes final or expired rows created before the default 7-day retention', async () => {
      await cleanup.service.run(NOW);

      expect(cleanup.authorizationRequests.calls).toEqual([
        {
          condition: '(status IN (:...finalStatuses) OR expires_at < :now) AND created_at < :cutoff',
          parameters: { finalStatuses: ['denied', 'logged', 'expired'], now: NOW, cutoff: ago(WEEK_MS) },
        },
      ]);
    });

    it('uses the configured retention', async () => {
      cleanup.config.CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_RETENTION_MS = String(DAY_MS);

      await cleanup.service.run(NOW);

      expect(cleanup.authorizationRequests.calls[0].parameters.cutoff).toEqual(ago(DAY_MS));
    });

    it('lets a create window larger than the retention win', async () => {
      cleanup.config.CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_RETENTION_MS = '1000';
      cleanup.config.CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_CREATE_WINDOW_MS = String(3 * DAY_MS);

      await cleanup.service.run(NOW);

      expect(cleanup.authorizationRequests.calls[0].parameters.cutoff).toEqual(ago(3 * DAY_MS));
    });

    it('falls back to the default create window (1 minute) when it is non-numeric', async () => {
      cleanup.config.CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_RETENTION_MS = '1000';
      cleanup.config.CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_CREATE_WINDOW_MS = 'nan';

      await cleanup.service.run(NOW);

      expect(cleanup.authorizationRequests.calls[0].parameters.cutoff).toEqual(ago(60000));
    });
  });

  describe('auth_refresh_tokens', () => {
    it('deletes rows expired before the default 7-day retention', async () => {
      await cleanup.service.run(NOW);

      expect(cleanup.refreshTokens.calls).toEqual([
        { condition: 'expires_at < :cutoff', parameters: { cutoff: ago(WEEK_MS) } },
      ]);
    });

    it('uses the configured retention', async () => {
      cleanup.config.CITADEL_PLACEHOLDER_REFRESH_TOKEN_RETENTION_MS = String(DAY_MS);

      await cleanup.service.run(NOW);

      expect(cleanup.refreshTokens.calls[0].parameters).toEqual({ cutoff: ago(DAY_MS) });
    });
  });

  describe('auth_account_edit_lockouts', () => {
    it('deletes unlocked rows not updated within the default 7-day retention', async () => {
      await cleanup.service.run(NOW);

      expect(cleanup.lockouts.calls).toEqual([
        {
          condition: '(locked_until IS NULL OR locked_until < :now) AND updated_at < :cutoff',
          parameters: { now: NOW, cutoff: ago(WEEK_MS) },
        },
      ]);
    });

    it('uses the configured retention', async () => {
      cleanup.config.CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS = String(DAY_MS);

      await cleanup.service.run(NOW);

      expect(cleanup.lockouts.calls[0].parameters.cutoff).toEqual(ago(DAY_MS));
    });

    it('keeps a configured retention above the 1-day minimum', async () => {
      cleanup.config.CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS = String(2 * DAY_MS);

      await cleanup.service.run(NOW);

      expect(cleanup.lockouts.calls[0].parameters.cutoff).toEqual(ago(2 * DAY_MS));
    });

    it.each(['60000', '1', String(DAY_MS - 1)])(
      'raises a configured retention of %p ms to the 1-day minimum',
      async (value) => {
        cleanup.config.CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS = value;

        await cleanup.service.run(NOW);

        expect(cleanup.lockouts.calls[0].parameters.cutoff).toEqual(ago(DAY_MS));
      },
    );
  });

  describe('non-positive retentions', () => {
    const values = ['0', '-1', String(-WEEK_MS), '', '   ', 'Infinity', '-Infinity'];

    describe.each(retentions(cleanup))('%s (%s)', (key, _table, repo) => {
      it.each(values)('falls back to the 7-day default when the env var is %p', async (value) => {
        cleanup.config[key] = value;

        await cleanup.service.run(NOW);

        expect(repo().calls[0].parameters.cutoff).toEqual(ago(WEEK_MS));
      });

      it('falls back to the 7-day default when the value is the number 0', async () => {
        cleanup.config[key] = 0;

        await cleanup.service.run(NOW);

        expect(repo().calls[0].parameters.cutoff).toEqual(ago(WEEK_MS));
      });
    });
  });
});
