import { PasswordResetService } from '../../../src/auth/password-recovery/password-reset.service.js';
import { userRow } from '../../support/auth/fixtures/auth-fixtures.js';
import { buildPasswordResetService, PasswordResetServiceHarness } from '../../support/auth/services/password-reset-service.js';

describe('PasswordResetService', () => {
  let service: PasswordResetService;
  let mocks: PasswordResetServiceHarness;

  beforeEach(() => {
    ({ service, mocks } = buildPasswordResetService());
  });

  describe('issueToken', () => {
    const user = userRow();

    it('creates a password-reset token hashed for that user', async () => {
      await service.issueToken(user);

      expect(mocks.passwordResetTokenRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 1, tokenHash: expect.any(String), usedAt: null }),
      );
    });

    it('resolves with the plaintext token and a matching reset URL', async () => {
      const result = await service.issueToken(user);

      expect(result.resetUrl).toBe(`http://localhost:3000/#/recover-password?token=${result.token}`);
    });

    it('never persists the plaintext token', async () => {
      const result = await service.issueToken(user);

      const savedTokenHash = mocks.passwordResetTokenRepository.save.mock.calls[0][0].tokenHash;

      expect(savedTokenHash).not.toBe(result.token);
    });

    it('does not emit any event', async () => {
      await service.issueToken(user);

      expect(mocks.eventEmitter.emit).not.toHaveBeenCalled();
    });
  });
});
