import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { IsNull } from 'typeorm';
import { ErrorCodes } from '../../core/error-codes.js';
import { AuthService, USER_DENIED_MESSAGE } from '../auth.service.js';
import { RevokedReason } from '../entities/refresh-token.entity.js';
import { User, UserStatus } from '../entities/user.entity.js';
import { UserApprovalConfig } from '../user-approval.config.js';
import {
  ACTIVE_REFRESH_TOKEN,
  deniedUserRow,
  expiredRefreshToken,
  pendingUserRow,
  registrationBody,
  revokedRefreshToken,
  userRow,
} from './support/auth-fixtures.js';
import { AuthServiceHarness, buildAuthService } from './support/auth-service.js';
import { expectHttpError, expectUnauthorized } from './support/expectations.js';

describe('AuthService', () => {
  let service: AuthService;
  let mocks: AuthServiceHarness;

  const activeToken = { ...ACTIVE_REFRESH_TOKEN };

  beforeEach(() => {
    ({ service, mocks } = buildAuthService());
  });

  describe('login', () => {
    let user: User;

    beforeEach(async () => {
      user = userRow({ passwordDigest: await bcrypt.hash('correct-password', 4) });
    });

    describe('when the username exists and the password matches', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(user);
      });

      it('resolves with the user and a signed access token', async () => {
        const result = await service.login({ username: 'darthjee', password: 'correct-password' });

        expect(result.user).toBe(user);
        expect(result.accessToken).toBe('signed-access-token');
      });

      it('looks the user up by username', async () => {
        await service.login({ username: 'darthjee', password: 'correct-password' });

        expect(mocks.userRepository.findOneBy).toHaveBeenCalledWith({ username: 'darthjee' });
      });

      it('delegates session minting to TokenService with the authenticated user', async () => {
        await service.login({ username: 'darthjee', password: 'correct-password' });

        expect(mocks.tokenService.issueTokens).toHaveBeenCalledWith(user);
      });
    });

    describe('when the password is wrong', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(user);
      });

      it('rejects with UnauthorizedException', async () => {
        await expectUnauthorized(
          service.login({ username: 'darthjee', password: 'wrong-password' }),
          'Invalid username or password',
        );
      });

      it('does not mint a session', async () => {
        await expectUnauthorized(service.login({ username: 'darthjee', password: 'wrong-password' }));

        expect(mocks.tokenService.issueTokens).not.toHaveBeenCalled();
      });
    });

    describe('when the username is unknown', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with UnauthorizedException', async () => {
        await expectUnauthorized(
          service.login({ username: 'nobody', password: 'whatever' }),
          'Invalid username or password',
        );
      });
    });

    describe('when the user is denied', () => {
      beforeEach(() => {
        user.status = UserStatus.DENIED;
        mocks.userRepository.findOneBy.mockResolvedValue(user);
      });

      it('answers a wrong password with the same 401 as an unknown user', async () => {
        await expectUnauthorized(
          service.login({ username: 'darthjee', password: 'wrong-password' }),
          'Invalid username or password',
        );
      });

      it('answers the correct password with 403 USER_DENIED', async () => {
        await expectHttpError(
          service.login({ username: 'darthjee', password: 'correct-password' }),
          403,
          ErrorCodes.USER_DENIED,
          'This account has been denied access',
        );
        expect(USER_DENIED_MESSAGE).toBe('This account has been denied access');
      });

      it('does not mint a session', async () => {
        await expect(
          service.login({ username: 'darthjee', password: 'correct-password' }),
        ).rejects.toThrow(ForbiddenException);

        expect(mocks.tokenService.issueTokens).not.toHaveBeenCalled();
      });
    });

    describe('when the user is pending', () => {
      beforeEach(() => {
        user.status = UserStatus.PENDING;
        mocks.userRepository.findOneBy.mockResolvedValue(user);
      });

      it('mints a normal session', async () => {
        const result = await service.login({ username: 'darthjee', password: 'correct-password' });

        expect(mocks.tokenService.issueTokens).toHaveBeenCalledWith(user);
        expect(result.accessToken).toBe('signed-access-token');
      });
    });
  });

  // Detailed recover() behavior (token creation, event shape,
  // enumeration-safety) is covered by `password-reset.service.spec.ts`,
  // where that logic actually lives — this only proves the delegation.
  describe('recover', () => {
    it('delegates to PasswordResetService#recover with the given dto', async () => {
      const dto = { email: 'darthjee@example.com' };

      await service.recover(dto);

      expect(mocks.passwordResetService.recover).toHaveBeenCalledWith(dto);
    });
  });

  describe('register', () => {
    describe('when the account is created successfully', () => {
      beforeEach(() => {
        mocks.userRepository.findOne.mockResolvedValue(null);
      });

      it('resolves with the created user and a signed access token', async () => {
        const result = await service.register(registrationBody());

        expect(result.user).toEqual(
          expect.objectContaining({ username: 'darthjee', email: 'darthjee@example.com' }),
        );
        expect(result.accessToken).toBe('signed-access-token');
      });

      it('delegates session minting to TokenService with the created user', async () => {
        await service.register(registrationBody());

        expect(mocks.tokenService.issueTokens).toHaveBeenCalledWith(
          expect.objectContaining({ username: 'darthjee', isAdmin: false }),
        );
      });

      it('creates the user with a hashed password digest', async () => {
        await service.register(registrationBody());

        const { passwordDigest } = mocks.userRepository.create.mock.calls[0][0];

        expect(passwordDigest).not.toBe('my-password');
        await expect(bcrypt.compare('my-password', passwordDigest)).resolves.toBe(true);
      });

      it('stores the user as approved when approval is not required', async () => {
        await service.register(registrationBody());

        expect(mocks.userRepository.create.mock.calls[0][0].status).toBe(UserStatus.APPROVED);
      });

      it('stores the user as pending when approval is required', async () => {
        const approvalRequired = buildAuthService({ userApprovalConfig: new UserApprovalConfig(true) });
        approvalRequired.mocks.userRepository.findOne.mockResolvedValue(null);

        await approvalRequired.service.register(registrationBody());

        expect(approvalRequired.mocks.userRepository.create.mock.calls[0][0].status).toBe(UserStatus.PENDING);
      });

      it('emits a user.registered event with the created user', async () => {
        const result = await service.register(registrationBody());

        expect(mocks.eventEmitter.emit).toHaveBeenCalledWith(
          'user.registered',
          expect.objectContaining({
            userId: result.user.id,
            username: 'darthjee',
            email: 'darthjee@example.com',
          }),
        );
      });
    });

    describe('when the username is already taken', () => {
      beforeEach(() => {
        mocks.userRepository.findOne.mockResolvedValue({ username: 'darthjee', email: 'other@example.com' });
      });

      it('rejects with a 409 ConflictException carrying USERNAME_TAKEN', async () => {
        await expectHttpError(
          service.register(registrationBody()),
          409,
          ErrorCodes.USERNAME_TAKEN,
          'username is not available',
        );
      });
    });

    describe('when the email is already taken', () => {
      beforeEach(() => {
        mocks.userRepository.findOne.mockResolvedValue({ username: 'someone-else', email: 'darthjee@example.com' });
      });

      it('rejects with a 409 ConflictException carrying EMAIL_TAKEN', async () => {
        await expectHttpError(
          service.register(registrationBody()),
          409,
          ErrorCodes.EMAIL_TAKEN,
          'email is not available',
        );
      });
    });
  });

  describe('assertAvailableForUpdate', () => {
    describe('when every value is available', () => {
      beforeEach(() => {
        mocks.userRepository.findOne.mockResolvedValue(null);
      });

      it('resolves', async () => {
        await expect(service.assertAvailableForUpdate(1, 'free', 'free@example.com')).resolves.toBeUndefined();
      });
    });

    describe.each([
      ['username', 'Username already in use', ErrorCodes.USERNAME_TAKEN, ['taken', undefined]],
      ['email', 'Email already in use', ErrorCodes.EMAIL_TAKEN, [undefined, 'taken@example.com']],
    ] as const)('when the %s is taken by another user', (_field, message, code, [username, email]) => {
      beforeEach(() => {
        mocks.userRepository.findOne.mockResolvedValue({ id: 2 });
      });

      it(`rejects with a 409 ConflictException carrying ${code}`, async () => {
        await expectHttpError(service.assertAvailableForUpdate(1, username, email), 409, code, message);
      });
    });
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

  describe('logout', () => {
    const sessionUuid = '11111111-2222-4333-8444-555555555555';

    it.each([
      ['an active', { revokedAt: null, revokedReason: null }],
      ['a rotated (stale)', { revokedAt: new Date(), revokedReason: RevokedReason.ROTATED }],
      ['an expired', { expiresAt: new Date(Date.now() - 1000) }],
    ])('revokes every active row of %s token\'s session with logout', async (_label, state) => {
      mocks.refreshTokenRepository.findOneBy.mockResolvedValue({ ...activeToken, sessionUuid, ...state });

      await service.logout('a-refresh-token');

      expect(mocks.refreshTokenRepository.findOneBy).toHaveBeenCalledWith({ tokenHash: 'hashed:a-refresh-token' });
      expect(mocks.refreshTokenRepository.update).toHaveBeenCalledWith(
        { userId: activeToken.userId, sessionUuid, revokedAt: IsNull() },
        { revokedAt: expect.any(Date), revokedReason: RevokedReason.LOGOUT },
      );
    });

    it('does nothing for an unknown token', async () => {
      mocks.refreshTokenRepository.findOneBy.mockResolvedValue(null);

      await expect(service.logout('unknown-token')).resolves.toBeUndefined();

      expect(mocks.refreshTokenRepository.update).not.toHaveBeenCalled();
    });
  });

  // Detailed token-validation/rejection-reason behavior is covered by
  // `password-reset.service.spec.ts` — this proves AuthService's own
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
