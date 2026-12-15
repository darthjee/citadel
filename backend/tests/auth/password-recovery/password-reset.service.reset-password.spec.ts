import { BadRequestException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { PasswordResetService } from '../../../src/auth/password-recovery/password-reset.service.js';
import { deniedUserRow, pendingUserRow, userRow } from '../../support/auth/fixtures/auth-fixtures.js';
import { buildPasswordResetService, PasswordResetServiceHarness } from '../../support/auth/services/password-reset-service.js';

describe('PasswordResetService', () => {
  let service: PasswordResetService;
  let mocks: PasswordResetServiceHarness;

  beforeEach(() => {
    ({ service, mocks } = buildPasswordResetService());
  });

  describe('resetPassword', () => {
    const activeToken = {
      id: 10,
      userId: 1,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    };

    const owner = userRow();

    describe('when the token is active', () => {
      beforeEach(() => {
        mocks.passwordResetTokenRepository.findOneBy.mockResolvedValue(activeToken);
        mocks.userRepository.findOneBy.mockResolvedValue(owner);
      });

      it('loads the token owner', async () => {
        await service.resetPassword({ token: 'a-token', password: 'new-password' });

        expect(mocks.userRepository.findOneBy).toHaveBeenCalledWith({ id: 1 });
      });

      it('resolves with the token owner\'s user id', async () => {
        await expect(
          service.resetPassword({ token: 'a-token', password: 'new-password' }),
        ).resolves.toBe(1);
      });

      it('updates the user with a freshly hashed password digest', async () => {
        await service.resetPassword({ token: 'a-token', password: 'new-password' });

        const [userId, { passwordDigest }] = mocks.userRepository.update.mock.calls[0];

        expect(userId).toBe(1);
        expect(passwordDigest).not.toBe('new-password');
        await expect(bcrypt.compare('new-password', passwordDigest)).resolves.toBe(true);
      });

      it('marks the token used', async () => {
        await service.resetPassword({ token: 'a-token', password: 'new-password' });

        expect(mocks.passwordResetTokenRepository.update).toHaveBeenCalledWith(10, {
          usedAt: expect.any(Date),
        });
      });
    });

    describe('when the token is active and its owner pending', () => {
      beforeEach(() => {
        mocks.passwordResetTokenRepository.findOneBy.mockResolvedValue(activeToken);
        mocks.userRepository.findOneBy.mockResolvedValue(pendingUserRow());
      });

      it('resets the password without touching the status', async () => {
        await expect(service.resetPassword({ token: 'a-token', password: 'new-password' })).resolves.toBe(1);

        const [, changes] = mocks.userRepository.update.mock.calls[0];

        expect(Object.keys(changes)).toEqual(['passwordDigest']);
      });
    });

    describe.each([
      ['denied', deniedUserRow()],
      ['missing', null],
    ])('when the token is active but its owner is %s', (_label, tokenOwner) => {
      let hashSpy: jest.SpyInstance;

      beforeEach(() => {
        mocks.passwordResetTokenRepository.findOneBy.mockResolvedValue(activeToken);
        mocks.userRepository.findOneBy.mockResolvedValue(tokenOwner);
        hashSpy = jest.spyOn(bcrypt, 'hash');
      });

      afterEach(() => {
        hashSpy.mockRestore();
      });

      it('rejects with the same BadRequestException as an unknown token', async () => {
        await expect(
          service.resetPassword({ token: 'a-token', password: 'new-password' }),
        ).rejects.toThrow(new BadRequestException('Invalid or expired token'));
      });

      it('never hashes the new password', async () => {
        await expect(service.resetPassword({ token: 'a-token', password: 'new-password' })).rejects.toThrow();

        expect(hashSpy).not.toHaveBeenCalled();
      });

      it('neither changes the password nor consumes the token', async () => {
        await expect(service.resetPassword({ token: 'a-token', password: 'new-password' })).rejects.toThrow();

        expect(mocks.userRepository.update).not.toHaveBeenCalled();
        expect(mocks.passwordResetTokenRepository.update).not.toHaveBeenCalled();
      });
    });

    describe('when the token is unknown', () => {
      beforeEach(() => {
        mocks.passwordResetTokenRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with BadRequestException', async () => {
        await expect(
          service.resetPassword({ token: 'unknown-token', password: 'new-password' }),
        ).rejects.toThrow(new BadRequestException('Invalid or expired token'));
      });
    });

    describe('when the token was already used', () => {
      beforeEach(() => {
        mocks.passwordResetTokenRepository.findOneBy.mockResolvedValue({ ...activeToken, usedAt: new Date() });
      });

      it('rejects with the same BadRequestException, preventing replay', async () => {
        await expect(
          service.resetPassword({ token: 'used-token', password: 'new-password' }),
        ).rejects.toThrow(new BadRequestException('Invalid or expired token'));
      });
    });

    describe('when the token has expired', () => {
      beforeEach(() => {
        mocks.passwordResetTokenRepository.findOneBy.mockResolvedValue({
          ...activeToken,
          expiresAt: new Date(Date.now() - 1000),
        });
      });

      it('rejects with the same BadRequestException', async () => {
        await expect(
          service.resetPassword({ token: 'expired-token', password: 'new-password' }),
        ).rejects.toThrow(new BadRequestException('Invalid or expired token'));
      });
    });
  });
});
