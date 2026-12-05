import { AuthService } from '../auth.service.js';
import { AuthServiceHarness, buildAuthService } from './support/auth-service.js';

describe('AuthService', () => {
  let service: AuthService;
  let mocks: AuthServiceHarness;

  beforeEach(() => {
    ({ service, mocks } = buildAuthService());
  });

  // Detailed recover() behavior (token creation, event shape,
  // enumeration-safety) is covered by `password-reset.service.*.spec.ts`,
  // where that logic actually lives — this only proves the delegation.
  describe('recover', () => {
    it('delegates to PasswordResetService#recover with the given dto', async () => {
      const dto = { email: 'darthjee@example.com' };

      await service.recover(dto);

      expect(mocks.passwordResetService.recover).toHaveBeenCalledWith(dto);
    });
  });
});
