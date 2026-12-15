import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { UserUpdateService } from '../../../src/auth/account/user-update.service.js';
import { AdminService } from '../../../src/auth/admin/admin.service.js';
import { User, UserStatus } from '../../../src/auth/entities/user.entity.js';
import { userRow } from '../../support/auth/fixtures/auth-fixtures.js';
import { AdminServiceHarness, buildAdminService } from '../../support/auth/services/admin-service.js';

describe('AdminService', () => {
  let service: AdminService;
  let mocks: AdminServiceHarness;

  beforeEach(() => {
    ({ service, mocks } = buildAdminService());
  });

  describe('editUser', () => {
    const user = userRow();

    describe('when the user exists', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(user);
      });

      it('applies a username change', async () => {
        const result = await service.editUser(1, { username: 'new-username' });

        expect(result).toBe(user);
        expect(mocks.userUpdateService.applyUserUpdate).toHaveBeenCalledWith(user, {
          username: 'new-username',
        });
      });

      it('applies an email change', async () => {
        await service.editUser(1, { email: 'new-email@example.com' });

        expect(mocks.userUpdateService.applyUserUpdate).toHaveBeenCalledWith(user, {
          email: 'new-email@example.com',
        });
      });

      it('applies a password change', async () => {
        await service.editUser(1, { newPassword: 'brand-new-password' });

        expect(mocks.userUpdateService.applyUserUpdate).toHaveBeenCalledWith(user, {
          newPassword: 'brand-new-password',
        });
      });

      it('checks availability excluding the target user itself', async () => {
        await service.editUser(1, { username: 'new-username', email: 'new-email@example.com' });

        expect(mocks.authService.assertAvailableForUpdate).toHaveBeenCalledWith(
          1,
          'new-username',
          'new-email@example.com',
        );
      });

      it('does not treat the value the user already has as a duplicate (self-exclusion)', async () => {
        await service.editUser(1, { username: 'darthjee', email: 'darthjee@example.com' });

        expect(mocks.authService.assertAvailableForUpdate).toHaveBeenCalledWith(1, undefined, undefined);
      });

      it('works identically when the target user is the calling admin', async () => {
        const result = await service.editUser(1, { username: 'new-username' });

        expect(result).toBe(user);
      });
    });

    describe('when the new username is already taken by another user', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(user);
        mocks.authService.assertAvailableForUpdate.mockRejectedValue(
          new ConflictException('Username already in use'),
        );
      });

      it('rejects with ConflictException without applying any changes', async () => {
        await expect(
          service.editUser(1, { username: 'taken-username' }),
        ).rejects.toThrow(new ConflictException('Username already in use'));

        expect(mocks.userUpdateService.applyUserUpdate).not.toHaveBeenCalled();
      });
    });

    describe('when the new email is already taken by another user', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(user);
        mocks.authService.assertAvailableForUpdate.mockRejectedValue(
          new ConflictException('Email already in use'),
        );
      });

      it('rejects with ConflictException without applying any changes', async () => {
        await expect(
          service.editUser(1, { email: 'taken@example.com' }),
        ).rejects.toThrow(new ConflictException('Email already in use'));

        expect(mocks.userUpdateService.applyUserUpdate).not.toHaveBeenCalled();
      });
    });

    describe('when a deny commits between the user load and the persist', () => {
      let storedRow: User;

      beforeEach(() => {
        storedRow = userRow();
        // Every read returns a fresh copy of the row (as a real DB read would); right after the
        // edit's first load, a concurrent deny commits on the stored row.
        mocks.userRepository.findOneBy.mockImplementationOnce(async () => {
          const loaded = { ...storedRow };
          storedRow.status = UserStatus.DENIED;

          return loaded;
        });
        mocks.userRepository.findOneBy.mockImplementation(async () => ({ ...storedRow }));
        mocks.userRepository.update.mockImplementation(async (_id, columns) => {
          Object.assign(storedRow, columns);

          return { affected: 1 };
        });

        ({ service } = buildAdminService({
          userRepository: mocks.userRepository,
          userUpdateService: new UserUpdateService(mocks.userRepository as never),
        }));
      });

      it('keeps the user denied while applying the admin edit', async () => {
        const result = await service.editUser(1, { username: 'vader' });

        expect(storedRow).toEqual(expect.objectContaining({ username: 'vader', status: UserStatus.DENIED }));
        expect(result).toEqual(expect.objectContaining({ username: 'vader', status: UserStatus.DENIED }));
      });
    });

    describe('when no username, email, or newPassword is provided', () => {
      it('rejects with BadRequestException without loading the user', async () => {
        await expect(service.editUser(1, {})).rejects.toThrow(BadRequestException);

        expect(mocks.userRepository.findOneBy).not.toHaveBeenCalled();
      });
    });

    describe('when the user does not exist', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with NotFoundException', async () => {
        await expect(service.editUser(404, { username: 'new-username' })).rejects.toThrow(
          NotFoundException,
        );
      });
    });
  });
});
