import { CronExpression } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { AUTH_CLEANUP_JOB_NAME } from '../../../src/auth/cleanup/auth-cleanup.service.js';
import { useAuthCleanupHarness } from '../../support/auth/services/auth-cleanup.js';

describe('AuthCleanupService', () => {
  const cleanup = useAuthCleanupHarness();

  describe('onModuleInit', () => {
    it('registers and starts an hourly job by default', () => {
      cleanup.service.onModuleInit();

      expect(cleanup.schedulerRegistry.addCronJob).toHaveBeenCalledWith(AUTH_CLEANUP_JOB_NAME, expect.any(CronJob));
      expect(cleanup.jobs[0].cronTime.source).toBe(CronExpression.EVERY_HOUR);
      expect(cleanup.jobs[0].isActive).toBe(true);
    });

    it('uses the hourly default when the env var is blank', () => {
      cleanup.config.CITADEL_PLACEHOLDER_AUTH_CLEANUP_CRON = '   ';

      cleanup.service.onModuleInit();

      expect(cleanup.jobs[0].cronTime.source).toBe(CronExpression.EVERY_HOUR);
    });

    it('respects a custom cron expression', () => {
      cleanup.config.CITADEL_PLACEHOLDER_AUTH_CLEANUP_CRON = '*/5 * * * *';

      cleanup.service.onModuleInit();

      expect(cleanup.jobs[0].cronTime.source).toBe('*/5 * * * *');
    });

    it.each(['off', 'OFF', ' off '])('registers nothing when the env var is %p', (value) => {
      cleanup.config.CITADEL_PLACEHOLDER_AUTH_CLEANUP_CRON = value;

      cleanup.service.onModuleInit();

      expect(cleanup.schedulerRegistry.addCronJob).not.toHaveBeenCalled();
    });

    it('runs a cleanup on each tick', async () => {
      cleanup.service.onModuleInit();

      await cleanup.jobs[0].fireOnTick();

      expect(cleanup.logger.info).toHaveBeenCalledWith('auth cleanup', expect.any(Object));
    });

    it('never lets a failing run escape into the scheduler', async () => {
      cleanup.logger.info.mockImplementation(() => {
        throw new Error('logger down');
      });
      cleanup.service.onModuleInit();

      await expect(cleanup.jobs[0].fireOnTick()).resolves.toBeUndefined();
      expect(cleanup.logger.error).toHaveBeenCalledWith('auth cleanup failed', { error: 'logger down' });
    });
  });
});
