import { EventEmitter2 } from '@nestjs/event-emitter';
import { UserApprovalConfig } from '../../../../src/auth/account/user-approval.config.js';
import { AuthService } from '../../../../src/auth/auth.service.js';
import { RefreshToken } from '../../../../src/auth/entities/refresh-token.entity.js';
import { User } from '../../../../src/auth/entities/user.entity.js';
import { PasswordResetService } from '../../../../src/auth/password-recovery/password-reset.service.js';
import { TokenService } from '../../../../src/auth/session/token.service.js';
import { repoMock, RepoMock } from '../doubles/repo.js';

export type AuthServiceHarness = {
  userRepository: RepoMock<User>;
  refreshTokenRepository: RepoMock<RefreshToken>;
  tokenService: {
    issueTokens: jest.Mock;
    rotateTokens: jest.Mock;
    hashToken: jest.Mock;
    revokeToken: jest.Mock;
    revokeUserTokens: jest.Mock;
  };
  eventEmitter: { emit: jest.Mock };
  passwordResetService: { recover: jest.Mock; resetPassword: jest.Mock };
  userApprovalConfig: UserApprovalConfig;
};

// Both session-minting methods of the fake `TokenService` resolve the same token pair.
function mintedSession(): jest.Mock {
  return jest.fn(async (user: User) => ({
    user,
    accessToken: 'signed-access-token',
    refreshToken: 'new-refresh-token',
  }));
}

function defaultMocks(): AuthServiceHarness {
  return {
    userRepository: repoMock<User>(),
    refreshTokenRepository: repoMock<RefreshToken>(),
    tokenService: {
      issueTokens: mintedSession(),
      rotateTokens: mintedSession(),
      hashToken: jest.fn((token: string) => `hashed:${token}`),
      revokeToken: jest.fn(async () => undefined),
      revokeUserTokens: jest.fn(async () => undefined),
    },
    eventEmitter: { emit: jest.fn() },
    passwordResetService: { recover: jest.fn(), resetPassword: jest.fn() },
    userApprovalConfig: new UserApprovalConfig(false),
  };
}

/**
 * Builds an `AuthService` over fresh test doubles. Registers no jest hooks:
 * call it from the spec's own `beforeEach`.
 *
 * @param {Partial<AuthServiceHarness>} overrides - Doubles replacing the defaults (shallow merge).
 * @returns {{ service: AuthService, mocks: AuthServiceHarness }} The service and the doubles it was built with.
 */
export function buildAuthService(
  overrides: Partial<AuthServiceHarness> = {},
): { service: AuthService; mocks: AuthServiceHarness } {
  const mocks = { ...defaultMocks(), ...overrides };
  const service = new AuthService(
    mocks.userRepository as never,
    mocks.refreshTokenRepository as never,
    mocks.tokenService as unknown as TokenService,
    mocks.eventEmitter as unknown as EventEmitter2,
    mocks.passwordResetService as unknown as PasswordResetService,
    mocks.userApprovalConfig,
  );

  return { service, mocks };
}
