import { ILike } from 'typeorm';
import { AdminService } from '../../../src/auth/admin/admin.service.js';
import { User, UserStatus } from '../../../src/auth/entities/user.entity.js';
import { AdminServiceHarness, buildAdminService } from '../../support/auth/services/admin-service.js';

describe('AdminService', () => {
  let service: AdminService;
  let mocks: AdminServiceHarness;

  beforeEach(() => {
    ({ service, mocks } = buildAdminService());
  });

  describe('searchUsers', () => {
    describe('when no query is given', () => {
      it('returns every user', async () => {
        const users = [{ id: 1 } as User, { id: 2 } as User];
        mocks.userRepository.find.mockResolvedValue(users);

        await expect(service.searchUsers()).resolves.toBe(users);
        expect(mocks.userRepository.find).toHaveBeenCalledWith();
      });
    });

    describe('when a query is given', () => {
      it('matches case-insensitively against username or email', async () => {
        const users = [{ id: 1, username: 'darthjee' } as User];
        mocks.userRepository.find.mockResolvedValue(users);

        const result = await service.searchUsers('darth');

        expect(result).toBe(users);
        expect(mocks.userRepository.find).toHaveBeenCalledWith({
          where: [{ username: ILike('%darth%') }, { email: ILike('%darth%') }],
        });
      });
    });

    describe.each(Object.values(UserStatus))('when only status %s is given', (status) => {
      it('filters by that status alone', async () => {
        const users = [{ id: 1, status } as User];
        mocks.userRepository.find.mockResolvedValue(users);

        await expect(service.searchUsers(undefined, status)).resolves.toBe(users);
        expect(mocks.userRepository.find).toHaveBeenCalledWith({ where: { status } });
      });
    });

    describe('when both a query and a status are given', () => {
      it('ANDs the status into both ILike branches', async () => {
        mocks.userRepository.find.mockResolvedValue([]);

        await service.searchUsers('darth', UserStatus.PENDING);

        expect(mocks.userRepository.find).toHaveBeenCalledWith({
          where: [
            { username: ILike('%darth%'), status: UserStatus.PENDING },
            { email: ILike('%darth%'), status: UserStatus.PENDING },
          ],
        });
      });
    });
  });
});
