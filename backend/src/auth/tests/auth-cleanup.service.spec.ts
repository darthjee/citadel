import { ConfigService } from '@nestjs/config';
import { CronExpression, SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { LoggerService } from '../../core/logger.service.js';
import { AUTH_CLEANUP_JOB_NAME, AuthCleanupService } from '../auth-cleanup.service.js';

type DeleteCall = { condition: string; parameters: Record<string, unknown> };

type RepoMock = {
  createQueryBuilder: jest.Mock;
  calls: DeleteCall[];
  execute: jest.Mock;
};

const NOW = new Date('2026-12-08T12:00:00.000Z');
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

function repoMock(affected = 0): RepoMock {
  const calls: DeleteCall[] = [];
  const execute = jest.fn(async () => ({ affected, raw: {} }));
  const createQueryBuilder = jest.fn(() => ({
    delete: () => ({
      where: (condition: string, parameters: Record<string, unknown>) => {
        calls.push({ condition, parameters });
        return { execute };
      },
    }),
  }));

  return { createQueryBuilder, calls, execute };
}

function ago(ms: number): Date {
  return new Date(NOW.getTime() - ms);
}

describe('AuthCleanupService', () => {
  let recoveryRequests: RepoMock;
  let resetTokens: RepoMock;
  let authorizationRequests: RepoMock;
  let refreshTokens: RepoMock;
  let lockouts: RepoMock;
  let config: Record<string, unknown>;
  let schedulerRegistry: { addCronJob: jest.Mock };
  let logger: { info: jest.Mock; error: jest.Mock };
  let service: AuthCleanupService;
  let jobs: CronJob[];

  beforeEach(() => {
    recoveryRequests = repoMock(1);
    resetTokens = repoMock(2);
    authorizationRequests = repoMock(3);
    refreshTokens = repoMock(4);
    lockouts = repoMock(5);
    config = {};
    jobs = [];
    schedulerRegistry = { addCronJob: jest.fn((_name: string, job: CronJob) => jobs.push(job)) };
    logger = { info: jest.fn(), error: jest.fn() };

    service = new AuthCleanupService(
      recoveryRequests as never,
      resetTokens as never,
      authorizationRequests as never,
      refreshTokens as never,
      lockouts as never,
      { get: (key: string) => config[key] } as unknown as ConfigService,
      schedulerRegistry as unknown as SchedulerRegistry,
      logger as unknown as LoggerService,
    );
  });

  afterEach(() => {
    jobs.forEach((job) => job.stop());
  });

  describe('run', () => {
    it('returns and logs the deleted-row count per table', async () => {
      const expected = {
        auth_password_recovery_requests: 1,
        auth_password_reset_tokens: 2,
        auth_authorization_requests: 3,
        auth_refresh_tokens: 4,
        auth_account_edit_lockouts: 5,
      };

      await expect(service.run(NOW)).resolves.toEqual(expected);
      expect(logger.info).toHaveBeenCalledWith('auth cleanup', expected);
    });

    it('counts 0 when the driver reports no affected rows', async () => {
      refreshTokens.execute.mockResolvedValue({ raw: {} });

      await expect(service.run(NOW)).resolves.toMatchObject({ auth_refresh_tokens: 0 });
    });

    it('defaults `now` to the current time', async () => {
      const before = Date.now();

      await service.run();

      const { parameters } = authorizationRequests.calls[0];
      expect((parameters.now as Date).getTime()).toBeGreaterThanOrEqual(before);
    });

    it('keeps running the other tables when one delete throws, and logs the failure', async () => {
      authorizationRequests.execute.mockRejectedValue(new Error('boom'));

      const counts = await service.run(NOW);

      expect(counts).not.toHaveProperty('auth_authorization_requests');
      expect(counts).toMatchObject({ auth_refresh_tokens: 4, auth_account_edit_lockouts: 5 });
      expect(logger.error).toHaveBeenCalledWith('auth cleanup table failed', {
        table: 'auth_authorization_requests',
        error: 'boom',
      });
    });

    it('logs a non-Error rejection as a string', async () => {
      lockouts.execute.mockRejectedValue('nope');

      await service.run(NOW);

      expect(logger.error).toHaveBeenCalledWith('auth cleanup table failed', {
        table: 'auth_account_edit_lockouts',
        error: 'nope',
      });
    });
  });

  describe('auth_password_recovery_requests', () => {
    it('deletes rows created before the default 7-day retention', async () => {
      await service.run(NOW);

      expect(recoveryRequests.calls).toEqual([
        { condition: 'created_at < :cutoff', parameters: { cutoff: ago(WEEK_MS) } },
      ]);
    });

    it('uses the configured retention', async () => {
      config.CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS = String(DAY_MS);

      await service.run(NOW);

      expect(recoveryRequests.calls[0].parameters).toEqual({ cutoff: ago(DAY_MS) });
    });

    it('lets a rate-limit window larger than the retention win', async () => {
      config.CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS = '1000';
      config.CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_WINDOW_MS = String(2 * DAY_MS);

      await service.run(NOW);

      expect(recoveryRequests.calls[0].parameters).toEqual({ cutoff: ago(2 * DAY_MS) });
    });

    it('falls back to the default window (15 minutes) when it is unset', async () => {
      config.CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS = '1000';

      await service.run(NOW);

      expect(recoveryRequests.calls[0].parameters).toEqual({ cutoff: ago(900000) });
    });

    it('falls back to the default retention when the env var is non-numeric', async () => {
      config.CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS = 'abc';

      await service.run(NOW);

      expect(recoveryRequests.calls[0].parameters).toEqual({ cutoff: ago(WEEK_MS) });
    });
  });

  describe('auth_password_reset_tokens', () => {
    it('deletes rows expired or used before the default 7-day retention', async () => {
      await service.run(NOW);

      expect(resetTokens.calls).toEqual([
        { condition: '(expires_at < :cutoff OR used_at < :cutoff)', parameters: { cutoff: ago(WEEK_MS) } },
      ]);
    });

    it('uses the configured retention, or the default when non-numeric', async () => {
      config.CITADEL_PLACEHOLDER_PASSWORD_RESET_TOKEN_RETENTION_MS = String(DAY_MS);
      await service.run(NOW);
      config.CITADEL_PLACEHOLDER_PASSWORD_RESET_TOKEN_RETENTION_MS = 'x';
      await service.run(NOW);

      expect(resetTokens.calls.map(({ parameters }) => parameters)).toEqual([
        { cutoff: ago(DAY_MS) },
        { cutoff: ago(WEEK_MS) },
      ]);
    });
  });

  describe('auth_authorization_requests', () => {
    it('deletes final or expired rows created before the default 7-day retention', async () => {
      await service.run(NOW);

      expect(authorizationRequests.calls).toEqual([
        {
          condition: '(status IN (:...finalStatuses) OR expires_at < :now) AND created_at < :cutoff',
          parameters: { finalStatuses: ['denied', 'logged', 'expired'], now: NOW, cutoff: ago(WEEK_MS) },
        },
      ]);
    });

    it('uses the configured retention', async () => {
      config.CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_RETENTION_MS = String(DAY_MS);

      await service.run(NOW);

      expect(authorizationRequests.calls[0].parameters.cutoff).toEqual(ago(DAY_MS));
    });

    it('lets a create window larger than the retention win', async () => {
      config.CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_RETENTION_MS = '1000';
      config.CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_CREATE_WINDOW_MS = String(3 * DAY_MS);

      await service.run(NOW);

      expect(authorizationRequests.calls[0].parameters.cutoff).toEqual(ago(3 * DAY_MS));
    });

    it('falls back to the default create window (1 minute) when it is non-numeric', async () => {
      config.CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_RETENTION_MS = '1000';
      config.CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_CREATE_WINDOW_MS = 'nan';

      await service.run(NOW);

      expect(authorizationRequests.calls[0].parameters.cutoff).toEqual(ago(60000));
    });
  });

  describe('auth_refresh_tokens', () => {
    it('deletes rows expired before the default 7-day retention', async () => {
      await service.run(NOW);

      expect(refreshTokens.calls).toEqual([
        { condition: 'expires_at < :cutoff', parameters: { cutoff: ago(WEEK_MS) } },
      ]);
    });

    it('uses the configured retention', async () => {
      config.CITADEL_PLACEHOLDER_REFRESH_TOKEN_RETENTION_MS = String(DAY_MS);

      await service.run(NOW);

      expect(refreshTokens.calls[0].parameters).toEqual({ cutoff: ago(DAY_MS) });
    });
  });

  describe('auth_account_edit_lockouts', () => {
    it('deletes unlocked rows not updated within the default 7-day retention', async () => {
      await service.run(NOW);

      expect(lockouts.calls).toEqual([
        {
          condition: '(locked_until IS NULL OR locked_until < :now) AND updated_at < :cutoff',
          parameters: { now: NOW, cutoff: ago(WEEK_MS) },
        },
      ]);
    });

    it('uses the configured retention', async () => {
      config.CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS = String(DAY_MS);

      await service.run(NOW);

      expect(lockouts.calls[0].parameters.cutoff).toEqual(ago(DAY_MS));
    });

    it('keeps a configured retention above the 1-day minimum', async () => {
      config.CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS = String(2 * DAY_MS);

      await service.run(NOW);

      expect(lockouts.calls[0].parameters.cutoff).toEqual(ago(2 * DAY_MS));
    });

    it.each(['60000', '1', String(DAY_MS - 1)])(
      'raises a configured retention of %p ms to the 1-day minimum',
      async (value) => {
        config.CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS = value;

        await service.run(NOW);

        expect(lockouts.calls[0].parameters.cutoff).toEqual(ago(DAY_MS));
      },
    );
  });

  describe('non-positive retentions', () => {
    const retentions: Array<[string, string, () => RepoMock]> = [
      ['CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS', 'auth_password_recovery_requests', () => recoveryRequests],
      ['CITADEL_PLACEHOLDER_PASSWORD_RESET_TOKEN_RETENTION_MS', 'auth_password_reset_tokens', () => resetTokens],
      ['CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_RETENTION_MS', 'auth_authorization_requests', () => authorizationRequests],
      ['CITADEL_PLACEHOLDER_REFRESH_TOKEN_RETENTION_MS', 'auth_refresh_tokens', () => refreshTokens],
      ['CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS', 'auth_account_edit_lockouts', () => lockouts],
    ];
    const values = ['0', '-1', String(-WEEK_MS), '', '   ', 'Infinity', '-Infinity'];

    describe.each(retentions)('%s (%s)', (key, _table, repo) => {
      it.each(values)('falls back to the 7-day default when the env var is %p', async (value) => {
        config[key] = value;

        await service.run(NOW);

        expect(repo().calls[0].parameters.cutoff).toEqual(ago(WEEK_MS));
      });

      it('falls back to the 7-day default when the value is the number 0', async () => {
        config[key] = 0;

        await service.run(NOW);

        expect(repo().calls[0].parameters.cutoff).toEqual(ago(WEEK_MS));
      });
    });
  });

  describe('onModuleInit', () => {
    it('registers and starts an hourly job by default', () => {
      service.onModuleInit();

      expect(schedulerRegistry.addCronJob).toHaveBeenCalledWith(AUTH_CLEANUP_JOB_NAME, expect.any(CronJob));
      expect(jobs[0].cronTime.source).toBe(CronExpression.EVERY_HOUR);
      expect(jobs[0].isActive).toBe(true);
    });

    it('uses the hourly default when the env var is blank', () => {
      config.CITADEL_PLACEHOLDER_AUTH_CLEANUP_CRON = '   ';

      service.onModuleInit();

      expect(jobs[0].cronTime.source).toBe(CronExpression.EVERY_HOUR);
    });

    it('respects a custom cron expression', () => {
      config.CITADEL_PLACEHOLDER_AUTH_CLEANUP_CRON = '*/5 * * * *';

      service.onModuleInit();

      expect(jobs[0].cronTime.source).toBe('*/5 * * * *');
    });

    it.each(['off', 'OFF', ' off '])('registers nothing when the env var is %p', (value) => {
      config.CITADEL_PLACEHOLDER_AUTH_CLEANUP_CRON = value;

      service.onModuleInit();

      expect(schedulerRegistry.addCronJob).not.toHaveBeenCalled();
    });

    it('runs a cleanup on each tick', async () => {
      service.onModuleInit();

      await jobs[0].fireOnTick();

      expect(logger.info).toHaveBeenCalledWith('auth cleanup', expect.any(Object));
    });

    it('never lets a failing run escape into the scheduler', async () => {
      logger.info.mockImplementation(() => {
        throw new Error('logger down');
      });
      service.onModuleInit();

      await expect(jobs[0].fireOnTick()).resolves.toBeUndefined();
      expect(logger.error).toHaveBeenCalledWith('auth cleanup failed', { error: 'logger down' });
    });
  });
});
