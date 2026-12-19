import { NotFoundException } from '@nestjs/common';
import { AdminService, CANNOT_DENY_SELF_MESSAGE } from '../../../src/auth/admin/admin.service.js';
import { RevokedReason } from '../../../src/auth/entities/refresh-token.entity.js';
import { User, UserStatus } from '../../../src/auth/entities/user.entity.js';
import { ErrorCodes } from '../../../src/core/errors/error-codes.js';
import { expectHttpError } from '../../support/auth/expectations/expectations.js';
import { AdminServiceHarness, buildAdminService } from '../../support/auth/services/admin-service.js';

describe('AdminService', () => {
  let service: AdminService;
  let mocks: AdminServiceHarness;

  beforeEach(() => {
    ({ service, mocks } = buildAdminService());
  });

  describe('denyUser', () => {
    const callerId = 1;
    const target = { id: 3, username: 'padawan', isAdmin: false, status: UserStatus.APPROVED } as User;

    describe('when the user does not exist', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with NotFoundException without writing anything', async () => {
        await expect(service.denyUser(404, callerId)).rejects.toThrow(new NotFoundException('User not found'));
        expect(mocks.userRepository.update).not.toHaveBeenCalled();
        expect(mocks.tokenService.revokeUserTokens).not.toHaveBeenCalled();
      });
    });

    describe('when the user is the caller', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue({ ...target, id: callerId, isAdmin: true });
      });

      it('rejects with 422 CANNOT_DENY_SELF without writing anything', async () => {
        await expectHttpError(
          service.denyUser(callerId, callerId),
          422,
          ErrorCodes.CANNOT_DENY_SELF,
          CANNOT_DENY_SELF_MESSAGE,
        );
        expect(mocks.userRepository.update).not.toHaveBeenCalled();
        expect(mocks.tokenService.revokeUserTokens).not.toHaveBeenCalled();
      });
    });

    describe.each([
      ['pending', { status: UserStatus.PENDING }],
      ['approved', { status: UserStatus.APPROVED }],
      ['already denied', { status: UserStatus.DENIED }],
      ['another admin', { isAdmin: true }],
    ])('when the user is %s', (_label, attrs) => {
      const denied = { ...target, ...attrs, status: UserStatus.DENIED } as User;

      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValueOnce({ ...target, ...attrs }).mockResolvedValueOnce(denied);
        mocks.userRepository.update.mockResolvedValue({ affected: 1 });
      });

      it('sets the status to denied, then revokes every active token with admin_denied', async () => {
        await service.denyUser(3, callerId);

        expect(mocks.userRepository.update).toHaveBeenCalledWith({ id: 3 }, { status: UserStatus.DENIED });
        expect(mocks.tokenService.revokeUserTokens).toHaveBeenCalledWith(3, RevokedReason.ADMIN_DENIED);
        expect(mocks.userRepository.update.mock.invocationCallOrder[0]).toBeLessThan(
          mocks.tokenService.revokeUserTokens.mock.invocationCallOrder[0],
        );
      });

      it('returns the re-read row', async () => {
        await expect(service.denyUser(3, callerId)).resolves.toBe(denied);
      });
    });

    describe('when the bulk revoke fails', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(target);
        mocks.userRepository.update.mockResolvedValue({ affected: 1 });
        mocks.tokenService.revokeUserTokens.mockRejectedValue(new Error('revoke failed'));
      });

      it('rejects after the status update has been written', async () => {
        await expect(service.denyUser(3, callerId)).rejects.toThrow('revoke failed');
        expect(mocks.userRepository.update).toHaveBeenCalledWith({ id: 3 }, { status: UserStatus.DENIED });
      });
    });
  });
});
