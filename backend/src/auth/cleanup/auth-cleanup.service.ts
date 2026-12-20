import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CronExpression, SchedulerRegistry } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { CronJob } from 'cron';
import { ObjectLiteral, Repository } from 'typeorm';
import { LoggerService } from '../../core/logging/logger.service.js';
import { getNumberConfig } from '../../core/shared/numeric-config.js';
import { DEFAULT_AUTHORIZATION_REQUEST_CREATE_WINDOW_MS } from '../device-authorization/authorization-request-abuse-guard.service.js';
import { AccountEditLockout } from '../entities/account-edit-lockout.entity.js';
import { AuthorizationRequest } from '../entities/authorization-request.entity.js';
import { PasswordRecoveryRequest } from '../entities/password-recovery-request.entity.js';
import { PasswordResetToken } from '../entities/password-reset-token.entity.js';
import { RefreshToken } from '../entities/refresh-token.entity.js';
import { DEFAULT_PASSWORD_RECOVERY_WINDOW_MS } from '../password-recovery/password-recovery-abuse-guard.service.js';

// Default `auth_password_recovery_requests` retention (7 days, in milliseconds) used when
// `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS` is unset.
const DEFAULT_PASSWORD_RECOVERY_REQUEST_RETENTION_MS = 604800000;

// Default `auth_password_reset_tokens` retention (7 days, in milliseconds) used when
// `CITADEL_PLACEHOLDER_PASSWORD_RESET_TOKEN_RETENTION_MS` is unset.
const DEFAULT_PASSWORD_RESET_TOKEN_RETENTION_MS = 604800000;

// Default `auth_authorization_requests` retention (7 days, in milliseconds) used when
// `CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_RETENTION_MS` is unset.
const DEFAULT_AUTHORIZATION_REQUEST_RETENTION_MS = 604800000;

// Default `auth_refresh_tokens` retention (7 days, in milliseconds) used when
// `CITADEL_PLACEHOLDER_REFRESH_TOKEN_RETENTION_MS` is unset.
const DEFAULT_REFRESH_TOKEN_RETENTION_MS = 604800000;

// Default `auth_account_edit_lockouts` retention (7 days, in milliseconds) used when
// `CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS` is unset.
const DEFAULT_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS = 604800000;

// Minimum effective `auth_account_edit_lockouts` retention (1 day, in milliseconds): a shorter
// retention would let every cleanup run reset a user's failed-attempt counter, so an attacker
// could try MAX_ATTEMPTS-1 passwords per run without ever being locked.
const MIN_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS = 86400000;

/** The `SchedulerRegistry` name of the cleanup cron job. */
export const AUTH_CLEANUP_JOB_NAME = 'auth-cleanup';

/** The `CITADEL_PLACEHOLDER_AUTH_CLEANUP_CRON` value that disables the cleanup job. */
export const AUTH_CLEANUP_CRON_OFF = 'off';

/** The final `auth_authorization_requests` statuses: such a row is never read again. */
const FINAL_AUTHORIZATION_REQUEST_STATUSES = ['denied', 'logged', 'expired'];

type Pruner = (now: Date) => Promise<number>;

/**
 * Periodically deletes stale rows from the auth module's ever-growing tables
 * (`auth_password_recovery_requests`, `auth_password_reset_tokens`,
 * `auth_authorization_requests`, `auth_refresh_tokens`, `auth_account_edit_lockouts`).
 * Not exported from `AuthModule` — an internal job only. Depends only on injected
 * repositories/services — never reads env vars or global state directly (per
 * `docs/agents/contributing.md`'s DI rule).
 *
 * Each table is pruned by one idempotent `DELETE ... WHERE` statement, so overlapping or
 * repeated runs (e.g. several backend instances) are harmless. A row a rate-limit guard still
 * counts (inside its sliding window) or a lockout still in force is never deleted.
 *
 * The cron job is registered dynamically through `SchedulerRegistry` (the `@Cron()` decorator
 * cannot read `ConfigService`), from `CITADEL_PLACEHOLDER_AUTH_CLEANUP_CRON` (default: hourly).
 * The value `off` skips the registration. An invalid expression fails at boot.
 */
@Injectable()
export class AuthCleanupService implements OnModuleInit {
  private readonly passwordRecoveryRequestRepository: Repository<PasswordRecoveryRequest>;
  private readonly passwordResetTokenRepository: Repository<PasswordResetToken>;
  private readonly authorizationRequestRepository: Repository<AuthorizationRequest>;
  private readonly refreshTokenRepository: Repository<RefreshToken>;
  private readonly accountEditLockoutRepository: Repository<AccountEditLockout>;
  private readonly configService: ConfigService;
  private readonly schedulerRegistry: SchedulerRegistry;
  private readonly logger: LoggerService;

  /**
   * @param {Repository<PasswordRecoveryRequest>} passwordRecoveryRequestRepository - The
   *   recovery request-log repository.
   * @param {Repository<PasswordResetToken>} passwordResetTokenRepository - The password
   *   reset token repository.
   * @param {Repository<AuthorizationRequest>} authorizationRequestRepository - The
   *   authorization-request repository.
   * @param {Repository<RefreshToken>} refreshTokenRepository - The refresh token repository.
   * @param {Repository<AccountEditLockout>} accountEditLockoutRepository - The account-edit
   *   lockout repository.
   * @param {ConfigService} configService - Supplies the retention, window and cron config keys.
   * @param {SchedulerRegistry} schedulerRegistry - Registers the cleanup cron job.
   * @param {LoggerService} logger - The injected Core logger.
   */
  constructor(
    @InjectRepository(PasswordRecoveryRequest)
      passwordRecoveryRequestRepository: Repository<PasswordRecoveryRequest>,
    @InjectRepository(PasswordResetToken) passwordResetTokenRepository: Repository<PasswordResetToken>,
    @InjectRepository(AuthorizationRequest) authorizationRequestRepository: Repository<AuthorizationRequest>,
    @InjectRepository(RefreshToken) refreshTokenRepository: Repository<RefreshToken>,
    @InjectRepository(AccountEditLockout) accountEditLockoutRepository: Repository<AccountEditLockout>,
      configService: ConfigService,
      schedulerRegistry: SchedulerRegistry,
      logger: LoggerService,
  ) {
    this.passwordRecoveryRequestRepository = passwordRecoveryRequestRepository;
    this.passwordResetTokenRepository = passwordResetTokenRepository;
    this.authorizationRequestRepository = authorizationRequestRepository;
    this.refreshTokenRepository = refreshTokenRepository;
    this.accountEditLockoutRepository = accountEditLockoutRepository;
    this.configService = configService;
    this.schedulerRegistry = schedulerRegistry;
    this.logger = logger;
  }

  /**
   * Registers and starts the cleanup cron job, unless `CITADEL_PLACEHOLDER_AUTH_CLEANUP_CRON`
   * is `off`. Within one instance, a tick never overlaps a run still in progress.
   * @returns {void}
   */
  onModuleInit(): void {
    const expression = this.#cronExpression();

    if (expression.toLowerCase() === AUTH_CLEANUP_CRON_OFF) {
      return;
    }

    const job = CronJob.from({
      cronTime: expression,
      onTick: async (): Promise<void> => this.#runSafely(),
      // A tick arriving while the previous run is still in progress is skipped.
      waitForCompletion: true,
    });

    this.schedulerRegistry.addCronJob(AUTH_CLEANUP_JOB_NAME, job);
    job.start();
  }

  /**
   * Runs one cleanup: the five deletes, one after another. A failure in one table is logged
   * and does not stop the others; the counts are logged as `auth cleanup`.
   * @param {Date} [now] - The reference instant every cutoff is computed from.
   * @returns {Promise<Record<string, number>>} The deleted-row count per table name (a table
   *   whose delete failed is left out).
   */
  async run(now: Date = new Date()): Promise<Record<string, number>> {
    const counts: Record<string, number> = {};

    for (const [table, prune] of this.#pruners()) {
      const deleted = await this.#tryPrune(table, prune, now);

      if (deleted !== null) {
        counts[table] = deleted;
      }
    }

    this.logger.info('auth cleanup', counts);

    return counts;
  }

  async #runSafely(): Promise<void> {
    try {
      await this.run();
    } catch (error) {
      this.logger.error('auth cleanup failed', { error: this.#errorMessage(error) });
    }
  }

  async #tryPrune(table: string, prune: Pruner, now: Date): Promise<number | null> {
    try {
      return await prune(now);
    } catch (error) {
      this.logger.error('auth cleanup table failed', { table, error: this.#errorMessage(error) });
      return null;
    }
  }

  #pruners(): Array<[string, Pruner]> {
    return [
      ['auth_password_recovery_requests', (now) => this.#prunePasswordRecoveryRequests(now)],
      ['auth_password_reset_tokens', (now) => this.#prunePasswordResetTokens(now)],
      ['auth_authorization_requests', (now) => this.#pruneAuthorizationRequests(now)],
      ['auth_refresh_tokens', (now) => this.#pruneRefreshTokens(now)],
      ['auth_account_edit_lockouts', (now) => this.#pruneAccountEditLockouts(now)],
    ];
  }

  #prunePasswordRecoveryRequests(now: Date): Promise<number> {
    const age = Math.max(
      this.#retention('CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS', DEFAULT_PASSWORD_RECOVERY_REQUEST_RETENTION_MS),
      this.#ms('CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_WINDOW_MS', DEFAULT_PASSWORD_RECOVERY_WINDOW_MS),
    );

    return this.#deleteWhere(this.passwordRecoveryRequestRepository, 'created_at < :cutoff', {
      cutoff: this.#cutoff(now, age),
    });
  }

  #prunePasswordResetTokens(now: Date): Promise<number> {
    const age = this.#retention('CITADEL_PLACEHOLDER_PASSWORD_RESET_TOKEN_RETENTION_MS', DEFAULT_PASSWORD_RESET_TOKEN_RETENTION_MS);

    return this.#deleteWhere(this.passwordResetTokenRepository, '(expires_at < :cutoff OR used_at < :cutoff)', {
      cutoff: this.#cutoff(now, age),
    });
  }

  #pruneAuthorizationRequests(now: Date): Promise<number> {
    const age = Math.max(
      this.#retention('CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_RETENTION_MS', DEFAULT_AUTHORIZATION_REQUEST_RETENTION_MS),
      this.#ms('CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_CREATE_WINDOW_MS', DEFAULT_AUTHORIZATION_REQUEST_CREATE_WINDOW_MS),
    );

    return this.#deleteWhere(
      this.authorizationRequestRepository,
      '(status IN (:...finalStatuses) OR expires_at < :now) AND created_at < :cutoff',
      { finalStatuses: FINAL_AUTHORIZATION_REQUEST_STATUSES, now, cutoff: this.#cutoff(now, age) },
    );
  }

  #pruneRefreshTokens(now: Date): Promise<number> {
    const age = this.#retention('CITADEL_PLACEHOLDER_REFRESH_TOKEN_RETENTION_MS', DEFAULT_REFRESH_TOKEN_RETENTION_MS);

    return this.#deleteWhere(this.refreshTokenRepository, 'expires_at < :cutoff', { cutoff: this.#cutoff(now, age) });
  }

  #pruneAccountEditLockouts(now: Date): Promise<number> {
    const age = Math.max(
      this.#retention('CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS', DEFAULT_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS),
      MIN_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS,
    );

    return this.#deleteWhere(
      this.accountEditLockoutRepository,
      '(locked_until IS NULL OR locked_until < :now) AND updated_at < :cutoff',
      { now, cutoff: this.#cutoff(now, age) },
    );
  }

  async #deleteWhere<T extends ObjectLiteral>(
    repository: Repository<T>,
    condition: string,
    parameters: ObjectLiteral,
  ): Promise<number> {
    const result = await repository.createQueryBuilder().delete().where(condition, parameters).execute();

    return result.affected ?? 0;
  }

  #cutoff(now: Date, ageMs: number): Date {
    return new Date(now.getTime() - ageMs);
  }

  #ms(key: string, fallback: number): number {
    return getNumberConfig(this.configService, key, fallback);
  }

  // A retention that is not a positive finite number (0 — including a blank env var —,
  // negative, NaN, Infinity) falls back to its default: a non-positive retention would put the
  // cutoff at or after `now` and delete rows still in use (unexpired refresh/reset tokens).
  #retention(key: string, fallback: number): number {
    const value = this.#ms(key, fallback);

    return Number.isFinite(value) && value > 0 ? value : fallback;
  }

  #cronExpression(): string {
    const raw = this.configService.get<string>('CITADEL_PLACEHOLDER_AUTH_CLEANUP_CRON');

    return raw?.trim() || CronExpression.EVERY_HOUR;
  }

  #errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
