import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../../../src/auth/auth.service.js';
import { RevokedReason } from '../../../src/auth/entities/refresh-token.entity.js';
import { expectUnauthorized } from '../../support/auth/expectations/expectations.js';
import { ACTIVE_REFRESH_TOKEN, deniedUserRow, expiredRefreshToken, pendingUserRow, revokedRefreshToken, userRow } from '../../support/auth/fixtures/auth-fixtures.js';
import { AuthServiceHarness, buildAuthService } from '../../support/auth/services/auth-service.js';

describe('AuthService', () => {
  let service: AuthService;
  let mocks: AuthServiceHarness;

  const activeToken = { ...ACTIVE_REFRESH_TOKEN };

  beforeEach(() => {
    ({ service, mocks } = buildAuthService());
  });

  describe('refresh', () => {
    const user = userRow();

    describe('when the active token belongs to a pending user', () => {
      const pending = pendingUserRow();

      beforeEach(() => {
        mocks.refreshTokenRepository.findOneBy.mockResolvedValue(activeToken);
        mocks.userRepository.findOneBy.mockResolvedValue(pending);
      });

      it('rotates normally', async () => {
        await service.refresh('a-refresh-token');

        expect(mocks.tokenService.rotateTokens).toHaveBeenCalledWith(pending, activeToken);
        expect(mocks.tokenService.revokeToken).not.toHaveBeenCalled();
      });
    });

    describe('when the active token belongs to a denied user', () => {
      beforeEach(() => {
        mocks.refreshTokenRepository.findOneBy.mockResolvedValue(activeToken);
        mocks.userRepository.findOneBy.mockResolvedValue(deniedUserRow());
      });

      it('rejects with a plain 401', async () => {
        await expectUnauthorized(service.refresh('a-refresh-token'), 'Invalid or expired refresh token');
      });

      it('revokes only the presented token, with admin_denied, without replay detection', async () => {
        await expectUnauthorized(service.refresh('a-refresh-token'));

        expect(mocks.tokenService.revokeToken).toHaveBeenCalledWith(activeToken.id, RevokedReason.ADMIN_DENIED);
        expect(mocks.tokenService.revokeUserTokens).not.toHaveBeenCalled();
        expect(mocks.tokenService.rotateTokens).not.toHaveBeenCalled();
      });
    });

    describe('when the refresh token is active', () => {
      beforeEach(() => {
        mocks.refreshTokenRepository.findOneBy.mockResolvedValue(activeToken);
        mocks.userRepository.findOneBy.mockResolvedValue(user);
      });

      it('resolves with the rotated token pair', async () => {
        const result = await service.refresh('a-refresh-token');

        expect(result.user).toBe(user);
        expect(result.accessToken).toBe('signed-access-token');
        expect(result.refreshToken).not.toBe('a-refresh-token');
      });

      it('delegates the atomic rotation to TokenService with the reloaded user and the presented row', async () => {
        await service.refresh('a-refresh-token');

        expect(mocks.tokenService.rotateTokens).toHaveBeenCalledWith(user, activeToken);
        expect(mocks.tokenService.issueTokens).not.toHaveBeenCalled();
        expect(mocks.tokenService.revokeUserTokens).not.toHaveBeenCalled();
      });

      it('propagates a lost rotation race as 401', async () => {
        mocks.tokenService.rotateTokens.mockRejectedValue(
          new UnauthorizedException('Invalid or expired refresh token'),
        );

        await expectUnauthorized(service.refresh('a-refresh-token'), 'Invalid or expired refresh token');
      });
    });

    describe('when the token user no longer exists', () => {
      beforeEach(() => {
        mocks.refreshTokenRepository.findOneBy.mockResolvedValue(activeToken);
        mocks.userRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with UnauthorizedException without rotating', async () => {
        await expectUnauthorized(service.refresh('a-refresh-token'), 'Invalid refresh token');
        expect(mocks.tokenService.rotateTokens).not.toHaveBeenCalled();
      });
    });

    describe('when the refresh token is unknown', () => {
      beforeEach(() => {
        mocks.refreshTokenRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with UnauthorizedException', async () => {
        await expectUnauthorized(service.refresh('unknown-token'), 'Invalid or expired refresh token');
      });
    });

    describe('when the refresh token was already rotated', () => {
      beforeEach(() => {
        mocks.refreshTokenRepository.findOneBy.mockResolvedValue(revokedRefreshToken());
      });

      it('rejects with UnauthorizedException, preventing replay', async () => {
        await expectUnauthorized(service.refresh('reused-token'), 'Invalid or expired refresh token');
      });

      it('treats the replay as a compromise signal, revoking every active token with replay_detected', async () => {
        await expectUnauthorized(service.refresh('reused-token'));

        expect(mocks.tokenService.revokeUserTokens).toHaveBeenCalledWith(
          activeToken.userId,
          RevokedReason.REPLAY_DETECTED,
        );
        expect(mocks.tokenService.rotateTokens).not.toHaveBeenCalled();
      });
    });

    describe.each([
      RevokedReason.LOGOUT,
      RevokedReason.PASSWORD_RESET,
      RevokedReason.REPLAY_DETECTED,
      RevokedReason.ADMIN_DENIED,
    ])(
      'when the refresh token was revoked with %s',
      (reason) => {
        beforeEach(() => {
          mocks.refreshTokenRepository.findOneBy.mockResolvedValue(revokedRefreshToken(reason));
        });

        it('rejects with a plain 401, without replay detection', async () => {
          await expectUnauthorized(service.refresh('revoked-token'), 'Invalid or expired refresh token');
          expect(mocks.tokenService.revokeUserTokens).not.toHaveBeenCalled();
          expect(mocks.tokenService.rotateTokens).not.toHaveBeenCalled();
        });
      },
    );

    describe('when an expired refresh token was rotated', () => {
      beforeEach(() => {
        mocks.refreshTokenRepository.findOneBy.mockResolvedValue({
          ...revokedRefreshToken(RevokedReason.ROTATED),
          expiresAt: expiredRefreshToken().expiresAt,
        });
      });

      it('rejects with 401 before the revocation check, without replay detection', async () => {
        await expectUnauthorized(service.refresh('old-rotated-token'), 'Invalid or expired refresh token');
        expect(mocks.tokenService.revokeUserTokens).not.toHaveBeenCalled();
      });
    });

    describe('when the refresh token has expired', () => {
      beforeEach(() => {
        mocks.refreshTokenRepository.findOneBy.mockResolvedValue(expiredRefreshToken());
      });

      it('rejects with UnauthorizedException', async () => {
        await expectUnauthorized(service.refresh('expired-token'), 'Invalid or expired refresh token');
      });

      it('does not treat plain expiry as a compromise signal, leaving the token family untouched', async () => {
        await expectUnauthorized(service.refresh('expired-token'));

        expect(mocks.tokenService.revokeUserTokens).not.toHaveBeenCalled();
      });
    });
  });
});
