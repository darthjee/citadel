import { NotFoundException } from '@nestjs/common';
import { AdminService } from '../../../src/auth/admin/admin.service.js';
import { userRow } from '../../support/auth/fixtures/auth-fixtures.js';
import { AdminServiceHarness, buildAdminService } from '../../support/auth/services/admin-service.js';

describe('AdminService', () => {
  let service: AdminService;
  let mocks: AdminServiceHarness;

  beforeEach(() => {
    ({ service, mocks } = buildAdminService());
  });

  describe('generateRecoveryLink', () => {
    const user = userRow();

    describe('when the user exists', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(user);
        mocks.passwordResetService.issueToken.mockResolvedValue({
          token: 'plaintext-token',
          resetUrl: 'http://localhost:3000/#/recover-password?token=plaintext-token',
        });
      });

      it('mints a token for that user and returns its resetUrl', async () => {
        await expect(service.generateRecoveryLink(1)).resolves.toEqual({
          resetUrl: 'http://localhost:3000/#/recover-password?token=plaintext-token',
        });
        expect(mocks.passwordResetService.issueToken).toHaveBeenCalledWith(user);
      });
    });

    describe('when the user does not exist', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with NotFoundException', async () => {
        await expect(service.generateRecoveryLink(404)).rejects.toThrow(NotFoundException);
        expect(mocks.passwordResetService.issueToken).not.toHaveBeenCalled();
      });
    });
  });
});
