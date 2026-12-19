import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import type { DataSource, Repository } from 'typeorm';
import { AuthCleanupService } from '../../../../src/auth/cleanup/auth-cleanup.service.js';
import { AccountEditLockout } from '../../../../src/auth/entities/account-edit-lockout.entity.js';
import { AuthorizationRequest, AuthorizationRequestStatus } from '../../../../src/auth/entities/authorization-request.entity.js';
import { PasswordRecoveryRequest } from '../../../../src/auth/entities/password-recovery-request.entity.js';
import { PasswordResetToken } from '../../../../src/auth/entities/password-reset-token.entity.js';
import { RefreshToken } from '../../../../src/auth/entities/refresh-token.entity.js';
import { LoggerService } from '../../../../src/core/logging/logger.service.js';
import { createTestDataSource, resetDatabase } from '../../../database/integration/test-data-source.js';

// Whole seconds only, so `datetime` columns without fractional precision round-trip exactly.
const NOW = new Date('2026-06-01T12:00:00.000Z');
const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;

function ago(ms: number): Date {
  return new Date(NOW.getTime() - ms);
}

function ahead(ms: number): Date {
  return new Date(NOW.getTime() + ms);
}

describe('AuthCleanupService#run (MySQL)', () => {
  let ds: DataSource;
  let recoveryRequests: Repository<PasswordRecoveryRequest>;
  let resetTokens: Repository<PasswordResetToken>;
  let authorizationRequests: Repository<AuthorizationRequest>;
  let refreshTokens: Repository<RefreshToken>;
  let lockouts: Repository<AccountEditLockout>;
  let config: Record<string, string>;
  let service: AuthCleanupService;

  beforeAll(async () => {
    ds = await createTestDataSource();
    await resetDatabase(ds);
    await ds.runMigrations();

    recoveryRequests = ds.getRepository(PasswordRecoveryRequest);
    resetTokens = ds.getRepository(PasswordResetToken);
    authorizationRequests = ds.getRepository(AuthorizationRequest);
    refreshTokens = ds.getRepository(RefreshToken);
    lockouts = ds.getRepository(AccountEditLockout);
  });

  beforeEach(async () => {
    for (const repo of [recoveryRequests, resetTokens, authorizationRequests, refreshTokens, lockouts]) {
      await repo.createQueryBuilder().delete().execute();
    }

    config = {};
    service = new AuthCleanupService(
      recoveryRequests,
      resetTokens,
      authorizationRequests,
      refreshTokens,
      lockouts,
      { get: (key: string) => config[key] } as unknown as ConfigService,
      {} as SchedulerRegistry,
      { info: jest.fn(), error: jest.fn() } as unknown as LoggerService,
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  async function seedRecoveryRequest(label: string, createdAt: Date): Promise<void> {
    await recoveryRequests.insert({ emailHash: label, requestIp: '203.0.113.1', createdAt });
  }

  async function seedResetToken(label: string, expiresAt: Date, usedAt: Date | null = null): Promise<void> {
    await resetTokens.insert({ tokenHash: label, userId: 1, expiresAt, usedAt });
  }

  async function seedAuthorizationRequest(
    label: string,
    status: AuthorizationRequestStatus,
    createdAt: Date,
    expiresAt: Date,
  ): Promise<void> {
    await authorizationRequests.insert({
      uuid: label,
      pollTokenHash: label,
      username: 'darthjee',
      userId: 1,
      status,
      requestIp: '203.0.113.1',
      requestUserAgent: 'jest',
      createdAt,
      expiresAt,
    });
  }

  async function seedRefreshToken(label: string, expiresAt: Date, revokedAt: Date | null = null): Promise<void> {
    await refreshTokens.insert({
      tokenHash: label,
      userId: 1,
      expiresAt,
      revokedAt,
      sessionUuid: randomUUID(),
      startedAt: ago(10 * DAY_MS),
    });
  }

  async function seedLockout(userId: number, lockedUntil: Date | null, updatedAt: Date): Promise<void> {
    await lockouts.insert({ userId, failedAttempts: 1, lockedUntil, createdAt: updatedAt, updatedAt });
  }

  it('deletes only stale rows from every table and returns the counts', async () => {
    await seedRecoveryRequest('recovery-stale', ago(WEEK_MS + MINUTE_MS));
    await seedRecoveryRequest('recovery-retained', ago(WEEK_MS - MINUTE_MS));
    await seedRecoveryRequest('recovery-in-window', ago(MINUTE_MS));

    await seedResetToken('reset-expired-stale', ago(WEEK_MS + MINUTE_MS));
    await seedResetToken('reset-used-stale', ago(WEEK_MS - MINUTE_MS), ago(WEEK_MS + MINUTE_MS));
    await seedResetToken('reset-expired-retained', ago(WEEK_MS - MINUTE_MS));
    await seedResetToken('reset-used-retained', ago(6 * DAY_MS), ago(DAY_MS));
    await seedResetToken('reset-active', ahead(HOUR_MS));

    await seedAuthorizationRequest('authz-denied-stale', 'denied', ago(WEEK_MS + MINUTE_MS), ago(WEEK_MS));
    await seedAuthorizationRequest('authz-expired-stale', 'expired', ago(8 * DAY_MS), ago(8 * DAY_MS));
    await seedAuthorizationRequest('authz-open-timed-out-stale', 'open', ago(8 * DAY_MS), ago(8 * DAY_MS - HOUR_MS));
    await seedAuthorizationRequest('authz-logged-retained', 'logged', ago(WEEK_MS - MINUTE_MS), ago(6 * DAY_MS));
    await seedAuthorizationRequest('authz-open-unexpired', 'open', ago(8 * DAY_MS), ahead(HOUR_MS));
    await seedAuthorizationRequest('authz-approved-unexpired', 'approved', ago(8 * DAY_MS), ahead(HOUR_MS));

    await seedRefreshToken('refresh-expired-stale', ago(WEEK_MS + MINUTE_MS));
    await seedRefreshToken('refresh-expired-retained', ago(WEEK_MS - MINUTE_MS), ago(8 * DAY_MS));
    await seedRefreshToken('refresh-unexpired-revoked', ahead(DAY_MS), ago(10 * DAY_MS));
    await seedRefreshToken('refresh-active', ahead(DAY_MS));

    await seedLockout(1, null, ago(WEEK_MS + MINUTE_MS));
    await seedLockout(2, ago(8 * DAY_MS), ago(8 * DAY_MS));
    await seedLockout(3, null, ago(WEEK_MS - MINUTE_MS));
    await seedLockout(4, ahead(HOUR_MS), ago(8 * DAY_MS));

    await expect(service.run(NOW)).resolves.toEqual({
      auth_password_recovery_requests: 1,
      auth_password_reset_tokens: 2,
      auth_authorization_requests: 3,
      auth_refresh_tokens: 1,
      auth_account_edit_lockouts: 2,
    });

    expect((await recoveryRequests.find({ order: { id: 'ASC' } })).map(({ emailHash }) => emailHash))
      .toEqual(['recovery-retained', 'recovery-in-window']);
    expect((await resetTokens.find({ order: { id: 'ASC' } })).map(({ tokenHash }) => tokenHash))
      .toEqual(['reset-expired-retained', 'reset-used-retained', 'reset-active']);
    expect((await authorizationRequests.find({ order: { id: 'ASC' } })).map(({ uuid }) => uuid))
      .toEqual(['authz-logged-retained', 'authz-open-unexpired', 'authz-approved-unexpired']);
    expect((await refreshTokens.find({ order: { id: 'ASC' } })).map(({ tokenHash }) => tokenHash))
      .toEqual(['refresh-expired-retained', 'refresh-unexpired-revoked', 'refresh-active']);
    expect((await lockouts.find({ order: { id: 'ASC' } })).map(({ userId }) => userId)).toEqual([3, 4]);
  });

  it('is idempotent: a second run deletes nothing more', async () => {
    await seedRefreshToken('refresh-expired-stale', ago(WEEK_MS + MINUTE_MS));
    await seedRefreshToken('refresh-active', ahead(DAY_MS));

    await service.run(NOW);

    await expect(service.run(NOW)).resolves.toMatchObject({ auth_refresh_tokens: 0 });
    expect(await refreshTokens.count()).toBe(1);
  });

  it('keeps rows a rate-limit window still counts when the retention is shorter', async () => {
    config.CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS = String(MINUTE_MS);
    config.CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_RETENTION_MS = String(MINUTE_MS);
    config.CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_CREATE_WINDOW_MS = String(HOUR_MS);

    await seedRecoveryRequest('recovery-outside-window', ago(16 * MINUTE_MS));
    await seedRecoveryRequest('recovery-inside-window', ago(10 * MINUTE_MS));
    await seedAuthorizationRequest('authz-outside-window', 'denied', ago(HOUR_MS + MINUTE_MS), ago(HOUR_MS));
    await seedAuthorizationRequest('authz-inside-window', 'denied', ago(HOUR_MS - MINUTE_MS), ago(HOUR_MS / 2));

    await expect(service.run(NOW)).resolves.toMatchObject({
      auth_password_recovery_requests: 1,
      auth_authorization_requests: 1,
    });

    expect((await recoveryRequests.find()).map(({ emailHash }) => emailHash)).toEqual(['recovery-inside-window']);
    expect((await authorizationRequests.find()).map(({ uuid }) => uuid)).toEqual(['authz-inside-window']);
  });
});
