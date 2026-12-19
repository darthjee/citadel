import { ForbiddenException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { AuthService, USER_DENIED_MESSAGE } from '../../../src/auth/auth.service.js';
import { User, UserStatus } from '../../../src/auth/entities/user.entity.js';
import { ErrorCodes } from '../../../src/core/errors/error-codes.js';
import { expectHttpError, expectUnauthorized } from '../../support/auth/expectations/expectations.js';
import { userRow } from '../../support/auth/fixtures/auth-fixtures.js';
import { AuthServiceHarness, buildAuthService } from '../../support/auth/services/auth-service.js';

describe('AuthService', () => {
  let service: AuthService;
  let mocks: AuthServiceHarness;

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
});
