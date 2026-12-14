import { BadRequestException } from '@nestjs/common';
import { AuthService } from '../../../src/auth/auth.service.js';
import { RevokedReason } from '../../../src/auth/entities/refresh-token.entity.js';
import { AuthServiceHarness, buildAuthService } from '../../support/auth/services/auth-service.js';

describe('AuthService', () => {
  let service: AuthService;
  let mocks: AuthServiceHarness;

  beforeEach(() => {
    ({ service, mocks } = buildAuthService());
  });

  // Detailed token-validation/rejection-reason behavior is covered by
  // `password-reset.service.*.spec.ts` — this proves AuthService's own
  // contribution: revoking the user's other sessions on success, and
  // never revoking anything when the token is rejected.
  describe('resetPassword', () => {
    describe('when the token is valid', () => {
      beforeEach(() => {
        mocks.passwordResetService.resetPassword.mockResolvedValue(1);
      });

      it('revokes only the active refresh tokens of that user, with password_reset', async () => {
        await service.resetPassword({ token: 'a-token', password: 'new-password' });

        expect(mocks.tokenService.revokeUserTokens).toHaveBeenCalledWith(1, RevokedReason.PASSWORD_RESET);
      });
    });

    describe('when the token is rejected', () => {
      beforeEach(() => {
        mocks.passwordResetService.resetPassword.mockRejectedValue(
          new BadRequestException('Invalid or expired token'),
        );
      });

      it('propagates the BadRequestException', async () => {
        await expect(
          service.resetPassword({ token: 'bad-token', password: 'new-password' }),
        ).rejects.toThrow(new BadRequestException('Invalid or expired token'));
      });

      it('does not revoke any refresh tokens', async () => {
        await expect(
          service.resetPassword({ token: 'bad-token', password: 'new-password' }),
        ).rejects.toThrow(BadRequestException);

        expect(mocks.tokenService.revokeUserTokens).not.toHaveBeenCalled();
      });
    });
  });
});
