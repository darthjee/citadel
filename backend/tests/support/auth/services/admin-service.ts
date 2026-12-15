import { UserUpdateService } from '../../../../src/auth/account/user-update.service.js';
import { AdminService } from '../../../../src/auth/admin/admin.service.js';
import { AuthService } from '../../../../src/auth/auth.service.js';
import { User } from '../../../../src/auth/entities/user.entity.js';
import { PasswordResetService } from '../../../../src/auth/password-recovery/password-reset.service.js';
import { TokenService } from '../../../../src/auth/session/token.service.js';
import { MailService } from '../../../../src/mail/mail.service.js';
import { repoMock, RepoMock } from '../doubles/repo.js';

export type AdminServiceHarness = {
  userRepository: RepoMock<User>;
  authService: { assertAvailableForUpdate: jest.Mock };
  passwordResetService: { issueToken: jest.Mock };
  mailService: { sendEmailTemplate: jest.Mock };
  userUpdateService: { applyUserUpdate: jest.Mock } | UserUpdateService;
  tokenService: { revokeUserTokens: jest.Mock };
};

function defaultMocks(): AdminServiceHarness {
  return {
    userRepository: repoMock<User>(),
    authService: { assertAvailableForUpdate: jest.fn().mockResolvedValue(undefined) },
    passwordResetService: { issueToken: jest.fn() },
    mailService: { sendEmailTemplate: jest.fn() },
    userUpdateService: { applyUserUpdate: jest.fn().mockResolvedValue(undefined) },
    tokenService: { revokeUserTokens: jest.fn().mockResolvedValue(undefined) },
  };
}

/**
 * Builds an `AdminService` over fresh test doubles. Registers no jest hooks:
 * call it from the spec's own `beforeEach`.
 *
 * @param {Partial<AdminServiceHarness>} overrides - Doubles (or a real
 * `UserUpdateService`) replacing the defaults (shallow merge).
 * @returns {{ service: AdminService, mocks: AdminServiceHarness }} The service and what it was built with.
 */
export function buildAdminService(
  overrides: Partial<AdminServiceHarness> = {},
): { service: AdminService; mocks: AdminServiceHarness } {
  const mocks = { ...defaultMocks(), ...overrides };
  const service = new AdminService(
    mocks.userRepository as never,
    mocks.authService as unknown as AuthService,
    mocks.passwordResetService as unknown as PasswordResetService,
    mocks.mailService as unknown as MailService,
    mocks.userUpdateService as unknown as UserUpdateService,
    mocks.tokenService as unknown as TokenService,
  );

  return { service, mocks };
}
