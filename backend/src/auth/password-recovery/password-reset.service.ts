import { randomBytes } from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { PasswordRecoveryAbuseGuardService } from './password-recovery-abuse-guard.service.js';
import { LoggerService } from '../../core/logging/logger.service.js';
import { hashToken } from '../../core/shared/token-hash.js';
import { RecoverDto } from '../dto/recover.dto.js';
import { ResetPasswordDto } from '../dto/reset-password.dto.js';
import { PasswordResetToken } from '../entities/password-reset-token.entity.js';
import { User, UserStatus } from '../entities/user.entity.js';
import { PasswordRecoveryRequestedEvent } from '../events/password-recovery-requested.event.js';

// Default password-reset-token lifetime (30 minutes, in milliseconds) used
// when `CITADEL_PLACEHOLDER_PASSWORD_RESET_TOKEN_TTL_MS` is unset.
const DEFAULT_PASSWORD_RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

/**
 * The self-service password recovery flow's business logic — the private
 * helper `AuthService` delegates to (per the issue's "logic living in
 * `AuthService` (or a private helper it delegates to)" decision), split out
 * purely to keep `auth.service.ts` under the project's 300-line-per-file
 * convention. Not exported from `AuthModule` — an internal collaborator of
 * `AuthService` only, never injected elsewhere.
 */
@Injectable()
export class PasswordResetService {
  private readonly userRepository: Repository<User>;
  private readonly passwordResetTokenRepository: Repository<PasswordResetToken>;
  private readonly eventEmitter: EventEmitter2;
  private readonly configService: ConfigService;
  private readonly logger: LoggerService;
  private readonly abuseGuard: PasswordRecoveryAbuseGuardService;

  /**
   * @param {Repository<User>} userRepository - The Auth module's user repository.
   * @param {Repository<PasswordResetToken>} passwordResetTokenRepository - The
   *   password-reset-token repository.
   * @param {EventEmitter2} eventEmitter - Fires the `password-recovery.requested` event.
   * @param {ConfigService} configService - Supplies `FRONTEND_BASE_URL` and
   *   the password-reset-token TTL.
   * @param {LoggerService} logger - The injected Core logger.
   * @param {PasswordRecoveryAbuseGuardService} abuseGuard - Throttles `recover`
   *   per client IP and per email.
   */
  constructor(
    @InjectRepository(User) userRepository: Repository<User>,
    @InjectRepository(PasswordResetToken) passwordResetTokenRepository: Repository<PasswordResetToken>,
      eventEmitter: EventEmitter2,
      configService: ConfigService,
      logger: LoggerService,
      abuseGuard: PasswordRecoveryAbuseGuardService,
  ) {
    this.userRepository = userRepository;
    this.passwordResetTokenRepository = passwordResetTokenRepository;
    this.eventEmitter = eventEmitter;
    this.configService = configService;
    this.logger = logger;
    this.abuseGuard = abuseGuard;
  }

  /**
   * Starts a self-service password recovery. Every request is first checked
   * against the per-IP/per-email throttle (`PasswordRecoveryAbuseGuardService`),
   * before the user lookup and whether or not the email has an account: a
   * throttled request is logged (without the email) and dropped — no lookup,
   * no request-log row, no token, no event. Otherwise the request is logged
   * in the request log and, when `dto.email` matches an approved or pending
   * account, a single-use `PasswordResetToken` is created and a
   * `password-recovery.requested` event is fired — both in a task deferred
   * with `setImmediate`, i.e. **after** `recover()` resolves. On the request
   * path every email gets the same work (the throttle check, the request-log
   * row, the user lookup and a log line), so neither the response nor its
   * timing depends on whether the email matched, per the enumeration-safety
   * contract (see `docs/agents/product.md`). A failure inside the deferred
   * task is caught and logged, never surfaced to the caller. A **denied**
   * user is treated exactly like an unknown email (same log line, no token,
   * no event).
   * @param {RecoverDto} dto - Carries the email to look up.
   * @param {string} ip - The requesting client's IP, counted by the throttle.
   * @returns {Promise<void>} Resolves once the throttle check, lookup and log
   *   lines are done (token issuance, if any, is still pending), whether or
   *   not the email matched an account or the request was throttled.
   */
  async recover(dto: RecoverDto, ip: string): Promise<void> {
    this.logger.info('password recovery requested', { context: 'PasswordResetService' });

    if (await this.abuseGuard.isOverLimit(ip, dto.email)) {
      this.logger.info('password recovery throttled', { context: 'PasswordResetService' });
      return;
    }

    await this.abuseGuard.record(ip, dto.email);

    const user = await this.userRepository.findOneBy({ email: dto.email });

    if (!user || user.status === UserStatus.DENIED) {
      this.logger.info('password recovery user not found', {
        context: 'PasswordResetService',
        email: dto.email,
      });
      return;
    }

    this.logger.info('password recovery user found', {
      context: 'PasswordResetService',
      email: dto.email,
      userId: user.id,
    });

    setImmediate(() => {
      void this.#issueAndNotify(user);
    });
  }

  /**
   * Mints a fresh single-use `PasswordResetToken` for the given user and
   * builds its recovery URL, without emitting any event or otherwise
   * assuming a self-service caller — shared by `recover()` (self-service)
   * and the admin recovery-link/send-recovery-email flows, so both mint
   * tokens the exact same way (same TTL config key, same hashing, same
   * `resetUrl` format).
   * @param {User} user - The user to mint a password-reset token for.
   * @returns {Promise<{ token: string; resetUrl: string }>} The plaintext
   *   token (never persisted — only its hash is stored) and the URL built
   *   from it.
   */
  async issueToken(user: User): Promise<{ token: string; resetUrl: string }> {
    const token = randomBytes(48).toString('hex');
    const ttlMs = this.configService.get<number>(
      'CITADEL_PLACEHOLDER_PASSWORD_RESET_TOKEN_TTL_MS',
      DEFAULT_PASSWORD_RESET_TOKEN_TTL_MS,
    );

    await this.passwordResetTokenRepository.save(
      this.passwordResetTokenRepository.create({
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + ttlMs),
        usedAt: null,
      }),
    );

    const resetUrl = `${this.configService.get<string>('FRONTEND_BASE_URL')}/#/recover-password?token=${token}`;

    return { token, resetUrl };
  }

  /**
   * Validates a password-reset token, updates the matching user's password,
   * and marks the token used (so it can't be replayed). Every rejection
   * reason (unknown token, already-used token, expired token) collapses
   * into the same generic error, per the issue's uniform-error contract —
   * the client never learns which case it hit. A valid token of a **denied**
   * (or missing) user gets that same error, checked before hashing the new
   * password, and the token is left unconsumed; a pending user resets
   * normally and stays pending.
   * @param {ResetPasswordDto} dto - Carries the token and the new password.
   * @returns {Promise<number>} The ID of the user whose password was reset,
   *   so the caller (`AuthService`) can revoke that user's other sessions.
   * @throws {BadRequestException} When the token is unknown, already used,
   *   expired, or belongs to a denied user.
   */
  async resetPassword(dto: ResetPasswordDto): Promise<number> {
    const tokenRow = await this.#findActiveToken(dto.token);
    const user = await this.userRepository.findOneBy({ id: tokenRow.userId });

    if (!user || user.status === UserStatus.DENIED) {
      throw new BadRequestException('Invalid or expired token');
    }

    const passwordDigest = await bcrypt.hash(dto.password, 10);

    await this.userRepository.update(tokenRow.userId, { passwordDigest });
    await this.passwordResetTokenRepository.update(tokenRow.id, { usedAt: new Date() });

    return tokenRow.userId;
  }

  // Deferred half of `recover()`: mints the token and fires the event. Never
  // rethrows — it runs detached from the request, so any failure is logged
  // here (without the email, token, or reset URL) instead of becoming an
  // unhandled rejection.
  async #issueAndNotify(user: User): Promise<void> {
    try {
      const { token, resetUrl } = await this.issueToken(user);

      this.eventEmitter.emit(
        'password-recovery.requested',
        new PasswordRecoveryRequestedEvent(user.id, token, resetUrl, user.email),
      );
    } catch (err) {
      this.logger.error('password recovery token not issued', {
        context: 'PasswordResetService',
        userId: user.id,
        reason: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async #findActiveToken(token: string): Promise<PasswordResetToken> {
    const tokenHash = hashToken(token);
    const tokenRow = await this.passwordResetTokenRepository.findOneBy({ tokenHash });

    if (!tokenRow || tokenRow.usedAt || tokenRow.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired token');
    }

    return tokenRow;
  }
}
