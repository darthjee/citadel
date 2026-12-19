import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { getNumberConfig } from '../../core/shared/numeric-config.js';
import { hashToken } from '../../core/shared/token-hash.js';
import { PasswordRecoveryRequest } from '../entities/password-recovery-request.entity.js';

// Default per-IP/per-email `recover` rate limit (request count) used when
// `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_LIMIT` is unset.
const DEFAULT_PASSWORD_RECOVERY_LIMIT = 5;

// Default `recover` rate-limit sliding window (15 minutes, in milliseconds) used when
// `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_WINDOW_MS` is unset. Exported so `AuthCleanupService`
// never prunes a row this guard still counts.
export const DEFAULT_PASSWORD_RECOVERY_WINDOW_MS = 900000;

/**
 * Rate-limiting logic for `POST /auth/recover.json`: counts recent unthrottled requests per
 * client IP and, separately, per normalized email, in the `auth_password_recovery_requests`
 * request log. Modelled on `AuthorizationRequestAbuseGuardService#isOverCreateLimit`. Not
 * exported from `AuthModule` — an internal collaborator of `PasswordResetService` only. Depends
 * only on injected repositories/services — never reads env vars or global state directly (per
 * `docs/agents/contributing.md`'s DI rule).
 *
 * The email is never persisted in plaintext: only the SHA-256 digest of its normalized form.
 * The normalization mirrors the accent- and case-insensitive `utf8mb4_0900_ai_ci` collation of
 * `auth_users.email`, so every spelling that resolves to the same user shares one count: Unicode
 * NFKD decomposition (folding compatibility forms such as fullwidth letters), then stripping
 * combining marks (accents), then trimming and lower-casing. It applies to counting only — the
 * user lookup is unchanged.
 */
@Injectable()
export class PasswordRecoveryAbuseGuardService {
  private readonly passwordRecoveryRequestRepository: Repository<PasswordRecoveryRequest>;
  private readonly configService: ConfigService;

  /**
   * @param {Repository<PasswordRecoveryRequest>} passwordRecoveryRequestRepository - The
   *   recovery request-log repository.
   * @param {ConfigService} configService - Supplies the rate-limit and window config keys.
   */
  constructor(
    @InjectRepository(PasswordRecoveryRequest)
      passwordRecoveryRequestRepository: Repository<PasswordRecoveryRequest>,
      configService: ConfigService,
  ) {
    this.passwordRecoveryRequestRepository = passwordRecoveryRequestRepository;
    this.configService = configService;
  }

  /**
   * Counts logged requests from `ip` and, separately, for `email` within the sliding window,
   * always computing both counts in parallel (never short-circuiting) so the timing does not
   * reveal which limit tripped.
   * @param {string} ip - The requesting client's IP address.
   * @param {string} email - The email the recovery was requested for (normalized before hashing).
   * @returns {Promise<boolean>} Whether either count is at/over the configured limit.
   */
  async isOverLimit(ip: string, email: string): Promise<boolean> {
    const windowStart = new Date(Date.now() - this.#windowMs());
    const limit = this.#limit();
    const [ipCount, emailCount] = await Promise.all([
      this.passwordRecoveryRequestRepository.count({
        where: { requestIp: ip, createdAt: MoreThan(windowStart) },
      }),
      this.passwordRecoveryRequestRepository.count({
        where: { emailHash: this.#emailHash(email), createdAt: MoreThan(windowStart) },
      }),
    ]);

    return ipCount >= limit || emailCount >= limit;
  }

  /**
   * Logs one unthrottled recovery request, storing only the hash of the normalized email.
   * @param {string} ip - The requesting client's IP address.
   * @param {string} email - The email the recovery was requested for (normalized before hashing).
   * @returns {Promise<void>} Resolves once the row is saved.
   */
  async record(ip: string, email: string): Promise<void> {
    await this.passwordRecoveryRequestRepository.save({ emailHash: this.#emailHash(email), requestIp: ip });
  }

  #emailHash(email: string): string {
    const folded = email.normalize('NFKD').replace(/\p{M}/gu, '');

    return hashToken(folded.trim().toLowerCase());
  }

  #limit(): number {
    return getNumberConfig(
      this.configService,
      'CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_LIMIT',
      DEFAULT_PASSWORD_RECOVERY_LIMIT,
    );
  }

  #windowMs(): number {
    return getNumberConfig(
      this.configService,
      'CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_WINDOW_MS',
      DEFAULT_PASSWORD_RECOVERY_WINDOW_MS,
    );
  }
}
