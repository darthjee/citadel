import { NotFoundException } from '@nestjs/common';
import { AdminService, USER_NOT_PENDING_MESSAGE } from '../../../src/auth/admin/admin.service.js';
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

  describe('approveUser', () => {
    const pending = { id: 3, username: 'padawan', status: UserStatus.PENDING } as User;
    const approved = { ...pending, status: UserStatus.APPROVED } as User;

    describe('when the user does not exist', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with NotFoundException without updating anything', async () => {
        await expect(service.approveUser(404)).rejects.toThrow(new NotFoundException('User not found'));
        expect(mocks.userRepository.update).not.toHaveBeenCalled();
      });
    });

    describe('when the user is pending', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValueOnce(pending).mockResolvedValueOnce(approved);
        mocks.userRepository.update.mockResolvedValue({ affected: 1 });
      });

      it('approves through a conditional update on the pending status', async () => {
        await service.approveUser(3);

        expect(mocks.userRepository.update).toHaveBeenCalledWith(
          { id: 3, status: UserStatus.PENDING },
          { status: UserStatus.APPROVED },
        );
      });

      it('returns the re-read row', async () => {
        await expect(service.approveUser(3)).resolves.toBe(approved);
        expect(mocks.userRepository.findOneBy).toHaveBeenCalledTimes(2);
      });
    });

    describe.each([
      ['approved', UserStatus.APPROVED],
      ['denied', UserStatus.DENIED],
      ['pending but concurrently denied', UserStatus.PENDING],
    ])('when the user is %s (the conditional update affects no row)', (_label, status) => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue({ ...pending, status });
        mocks.userRepository.update.mockResolvedValue({ affected: 0 });
      });

      it('rejects with 422 USER_NOT_PENDING', async () => {
        await expectHttpError(service.approveUser(3), 422, ErrorCodes.USER_NOT_PENDING, USER_NOT_PENDING_MESSAGE);
      });
    });
  });
});
