import bcrypt from 'bcryptjs';
import { UserApprovalConfig } from '../../../src/auth/account/user-approval.config.js';
import { AuthService } from '../../../src/auth/auth.service.js';
import { UserStatus } from '../../../src/auth/entities/user.entity.js';
import { ErrorCodes } from '../../../src/core/errors/error-codes.js';
import { expectHttpError } from '../../support/auth/expectations/expectations.js';
import { registrationBody } from '../../support/auth/fixtures/auth-fixtures.js';
import { AuthServiceHarness, buildAuthService } from '../../support/auth/services/auth-service.js';

describe('AuthService', () => {
  let service: AuthService;
  let mocks: AuthServiceHarness;

  beforeEach(() => {
    ({ service, mocks } = buildAuthService());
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
});
