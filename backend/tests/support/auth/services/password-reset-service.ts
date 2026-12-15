import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PasswordResetToken } from '../../../../src/auth/entities/password-reset-token.entity.js';
import { User } from '../../../../src/auth/entities/user.entity.js';
import { PasswordRecoveryAbuseGuardService } from '../../../../src/auth/password-recovery/password-recovery-abuse-guard.service.js';
import { PasswordResetService } from '../../../../src/auth/password-recovery/password-reset.service.js';
import { repoMock, RepoMock } from '../doubles/repo.js';

export type PasswordResetServiceHarness = {
  userRepository: RepoMock<User>;
  passwordResetTokenRepository: RepoMock<PasswordResetToken>;
  eventEmitter: { emit: jest.Mock };
  configService: { get: jest.Mock };
  logger: { info: jest.Mock; debug: jest.Mock; warn: jest.Mock; error: jest.Mock };
  abuseGuard: { isOverLimit: jest.Mock; record: jest.Mock };
};

// The fake `ConfigService` only knows the frontend base URL; any other key resolves its default.
function fakeConfigService(): { get: jest.Mock } {
  return {
    get: jest.fn((key: string, defaultValue?: unknown) => {
      if (key === 'FRONTEND_BASE_URL') {
        return 'http://localhost:3000';
      }

      return defaultValue;
    }),
  };
}

function defaultMocks(): PasswordResetServiceHarness {
  return {
    userRepository: repoMock<User>(),
    passwordResetTokenRepository: repoMock<PasswordResetToken>(),
    eventEmitter: { emit: jest.fn() },
    configService: fakeConfigService(),
    logger: { info: jest.fn(), debug: jest.fn(), warn: jest.fn(), error: jest.fn() },
    abuseGuard: { isOverLimit: jest.fn().mockResolvedValue(false), record: jest.fn() },
  };
}

/**
 * Builds a `PasswordResetService` over fresh test doubles. Registers no jest
 * hooks: call it from the spec's own `beforeEach`.
 *
 * @param {Partial<PasswordResetServiceHarness>} overrides - Doubles replacing the defaults (shallow merge).
 * @returns {{ service: PasswordResetService, mocks: PasswordResetServiceHarness }} The service and the doubles it was built with.
 */
export function buildPasswordResetService(
  overrides: Partial<PasswordResetServiceHarness> = {},
): { service: PasswordResetService; mocks: PasswordResetServiceHarness } {
  const mocks = { ...defaultMocks(), ...overrides };
  const service = new PasswordResetService(
    mocks.userRepository as never,
    mocks.passwordResetTokenRepository as never,
    mocks.eventEmitter as unknown as EventEmitter2,
    mocks.configService as unknown as ConfigService,
    mocks.logger as never,
    mocks.abuseGuard as unknown as PasswordRecoveryAbuseGuardService,
  );

  return { service, mocks };
}

/**
 * Lets the work `PasswordResetService#recover` defers with `setImmediate`
 * run to completion. Node drains the microtask queue after each
 * `setImmediate` callback, so one flush is enough for a resolved `save`
 * mock and the follow-up `emit` (or the error log) to complete.
 *
 * @returns {Promise<void>} Resolves once the deferred work has run.
 */
export function flushDeferred(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}
