import { AuthService } from '../../../src/auth/auth.service.js';
import { ErrorCodes } from '../../../src/core/errors/error-codes.js';
import { expectHttpError } from '../../support/auth/expectations/expectations.js';
import { AuthServiceHarness, buildAuthService } from '../../support/auth/services/auth-service.js';

describe('AuthService', () => {
  let service: AuthService;
  let mocks: AuthServiceHarness;

  beforeEach(() => {
    ({ service, mocks } = buildAuthService());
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
});
