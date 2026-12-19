import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { AuthCleanupService } from '../../../../src/auth/cleanup/auth-cleanup.service.js';
import { LoggerService } from '../../../../src/core/logging/logger.service.js';

export type DeleteCall = { condition: string; parameters: Record<string, unknown> };

export type DeleteRepoMock = {
  createQueryBuilder: jest.Mock;
  calls: DeleteCall[];
  execute: jest.Mock;
};

export const NOW = new Date('2026-12-08T12:00:00.000Z');
export const DAY_MS = 24 * 60 * 60 * 1000;
export const WEEK_MS = 7 * DAY_MS;

/**
 * Builds a fake TypeORM repository whose `createQueryBuilder().delete().where()`
 * chain records every delete condition and its parameters.
 *
 * @param affected - the `affected` row count the delete's `execute` resolves with.
 * @returns the repository mock, exposing the recorded `calls` and the `execute` stub.
 */
export function deleteRepoMock(affected = 0): DeleteRepoMock {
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

/**
 * Computes the date `ms` milliseconds before `NOW`.
 *
 * @param ms - how far back from `NOW`, in milliseconds.
 * @returns the resulting date.
 */
export function ago(ms: number): Date {
  return new Date(NOW.getTime() - ms);
}

export type AuthCleanupHarness = {
  recoveryRequests: DeleteRepoMock;
  resetTokens: DeleteRepoMock;
  authorizationRequests: DeleteRepoMock;
  refreshTokens: DeleteRepoMock;
  lockouts: DeleteRepoMock;
  config: Record<string, unknown>;
  schedulerRegistry: { addCronJob: jest.Mock };
  logger: { info: jest.Mock; error: jest.Mock };
  service: AuthCleanupService;
  jobs: CronJob[];
};

/**
 * Builds a fresh `AuthCleanupService` wired to five delete-repo mocks
 * (affected counts 1-5), an empty mutable config, a scheduler registry
 * collecting the added cron jobs and a logger mock.
 *
 * @returns the service together with every double it was built from.
 */
export function buildAuthCleanupHarness(): AuthCleanupHarness {
  const recoveryRequests = deleteRepoMock(1);
  const resetTokens = deleteRepoMock(2);
  const authorizationRequests = deleteRepoMock(3);
  const refreshTokens = deleteRepoMock(4);
  const lockouts = deleteRepoMock(5);
  const config: Record<string, unknown> = {};
  const jobs: CronJob[] = [];
  const schedulerRegistry = { addCronJob: jest.fn((_name: string, job: CronJob) => jobs.push(job)) };
  const logger = { info: jest.fn(), error: jest.fn() };

  const service = new AuthCleanupService(
    recoveryRequests as never,
    resetTokens as never,
    authorizationRequests as never,
    refreshTokens as never,
    lockouts as never,
    { get: (key: string) => config[key] } as unknown as ConfigService,
    schedulerRegistry as unknown as SchedulerRegistry,
    logger as unknown as LoggerService,
  );

  return {
    recoveryRequests, resetTokens, authorizationRequests, refreshTokens, lockouts,
    config, schedulerRegistry, logger, service, jobs,
  };
}

/**
 * Registers the `beforeEach`/`afterEach` scaffold shared by the auth-cleanup
 * specs: builds a fresh harness before each test and stops every collected
 * cron job afterwards. Must be called synchronously inside a `describe` body.
 *
 * @returns a context whose getters always point at the current test's harness.
 */
export function useAuthCleanupHarness(): AuthCleanupHarness {
  let current: AuthCleanupHarness;

  beforeEach(() => {
    current = buildAuthCleanupHarness();
  });

  afterEach(() => {
    current.jobs.forEach((job) => job.stop());
  });

  return {
    get recoveryRequests() {
      return current.recoveryRequests;
    },
    get resetTokens() {
      return current.resetTokens;
    },
    get authorizationRequests() {
      return current.authorizationRequests;
    },
    get refreshTokens() {
      return current.refreshTokens;
    },
    get lockouts() {
      return current.lockouts;
    },
    get config() {
      return current.config;
    },
    get schedulerRegistry() {
      return current.schedulerRegistry;
    },
    get logger() {
      return current.logger;
    },
    get service() {
      return current.service;
    },
    get jobs() {
      return current.jobs;
    },
  };
}

/**
 * Lists every retention env var with the table it governs and a lazy accessor
 * for that table's delete-repo mock, for `describe.each` tables.
 *
 * @param harness - the harness context whose repos the accessors read.
 * @returns `[envVar, table, repo]` tuples, one per cleaned-up table.
 */
export function retentions(harness: AuthCleanupHarness): Array<[string, string, () => DeleteRepoMock]> {
  return [
    ['CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS', 'auth_password_recovery_requests', () => harness.recoveryRequests],
    ['CITADEL_PLACEHOLDER_PASSWORD_RESET_TOKEN_RETENTION_MS', 'auth_password_reset_tokens', () => harness.resetTokens],
    ['CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_RETENTION_MS', 'auth_authorization_requests', () => harness.authorizationRequests],
    ['CITADEL_PLACEHOLDER_REFRESH_TOKEN_RETENTION_MS', 'auth_refresh_tokens', () => harness.refreshTokens],
    ['CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS', 'auth_account_edit_lockouts', () => harness.lockouts],
  ];
}
