import { IsNull } from 'typeorm';
import { AuthService } from '../../../src/auth/auth.service.js';
import { RevokedReason } from '../../../src/auth/entities/refresh-token.entity.js';
import { ACTIVE_REFRESH_TOKEN } from '../../support/auth/fixtures/auth-fixtures.js';
import { AuthServiceHarness, buildAuthService } from '../../support/auth/services/auth-service.js';

describe('AuthService', () => {
  let service: AuthService;
  let mocks: AuthServiceHarness;

  const activeToken = { ...ACTIVE_REFRESH_TOKEN };

  beforeEach(() => {
    ({ service, mocks } = buildAuthService());
  });

  describe('logout', () => {
    const sessionUuid = '11111111-2222-4333-8444-555555555555';

    it.each([
      ['an active', { revokedAt: null, revokedReason: null }],
      ['a rotated (stale)', { revokedAt: new Date(), revokedReason: RevokedReason.ROTATED }],
      ['an expired', { expiresAt: new Date(Date.now() - 1000) }],
    ])('revokes every active row of %s token\'s session with logout', async (_label, state) => {
      mocks.refreshTokenRepository.findOneBy.mockResolvedValue({ ...activeToken, sessionUuid, ...state });

      await service.logout('a-refresh-token');

      expect(mocks.refreshTokenRepository.findOneBy).toHaveBeenCalledWith({ tokenHash: 'hashed:a-refresh-token' });
      expect(mocks.refreshTokenRepository.update).toHaveBeenCalledWith(
        { userId: activeToken.userId, sessionUuid, revokedAt: IsNull() },
        { revokedAt: expect.any(Date), revokedReason: RevokedReason.LOGOUT },
      );
    });

    it('does nothing for an unknown token', async () => {
      mocks.refreshTokenRepository.findOneBy.mockResolvedValue(null);

      await expect(service.logout('unknown-token')).resolves.toBeUndefined();

      expect(mocks.refreshTokenRepository.update).not.toHaveBeenCalled();
    });
  });
});
