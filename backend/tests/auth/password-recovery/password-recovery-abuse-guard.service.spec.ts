import { ConfigService } from '@nestjs/config';
import { FindOperator } from 'typeorm';
import { PasswordRecoveryAbuseGuardService } from '../../../src/auth/password-recovery/password-recovery-abuse-guard.service.js';
import { hashToken } from '../../../src/core/shared/token-hash.js';

type CountWhere = { requestIp?: string; emailHash?: string; createdAt: FindOperator<Date> };

type RepoMock = {
  count: jest.Mock;
  save: jest.Mock;
};

const IP = '203.0.113.1';
const EMAIL = 'user@example.com';

function repoMock(): RepoMock {
  return {
    count: jest.fn(async () => 0),
    save: jest.fn(async (row: unknown) => row),
  };
}

function countWheres(repo: RepoMock): CountWhere[] {
  return repo.count.mock.calls.map(([options]: [{ where: CountWhere }]) => options.where);
}

describe('PasswordRecoveryAbuseGuardService', () => {
  let repository: RepoMock;
  let configService: { get: jest.Mock };
  let guard: PasswordRecoveryAbuseGuardService;

  beforeEach(() => {
    repository = repoMock();
    configService = { get: jest.fn().mockReturnValue(undefined) };

    guard = new PasswordRecoveryAbuseGuardService(repository as never, configService as unknown as ConfigService);
  });

  describe('isOverLimit', () => {
    it('returns false when both counts are below the default limit (5)', async () => {
      repository.count.mockResolvedValue(4);

      await expect(guard.isOverLimit(IP, EMAIL)).resolves.toBe(false);
    });

    it('returns true when only the per-IP count is at the limit', async () => {
      repository.count.mockImplementation(async ({ where }: { where: CountWhere }) => (where.requestIp ? 5 : 0));

      await expect(guard.isOverLimit(IP, EMAIL)).resolves.toBe(true);
    });

    it('returns true when only the per-email count is at the limit', async () => {
      repository.count.mockImplementation(async ({ where }: { where: CountWhere }) => (where.emailHash ? 5 : 0));

      await expect(guard.isOverLimit(IP, EMAIL)).resolves.toBe(true);
    });

    it('always computes both counts, even when the IP count is already over', async () => {
      repository.count.mockImplementation(async ({ where }: { where: CountWhere }) => (where.requestIp ? 99 : 0));

      await guard.isOverLimit(IP, EMAIL);

      expect(repository.count).toHaveBeenCalledTimes(2);
      expect(countWheres(repository)).toEqual([
        { requestIp: IP, createdAt: expect.any(FindOperator) },
        { emailHash: hashToken(EMAIL), createdAt: expect.any(FindOperator) },
      ]);
    });

    it('counts only rows newer than the default 15-minute window', async () => {
      const before = Date.now();

      await guard.isOverLimit(IP, EMAIL);

      const windowStart = (countWheres(repository)[0].createdAt.value as Date).getTime();
      expect(countWheres(repository)[0].createdAt.type).toBe('moreThan');
      expect(windowStart).toBeGreaterThanOrEqual(before - 900000);
      expect(windowStart).toBeLessThanOrEqual(Date.now() - 900000);
    });

    it('respects configured limit and window overrides', async () => {
      configService.get.mockImplementation((key: string) => {
        if (key === 'CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_LIMIT') return '2';
        if (key === 'CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_WINDOW_MS') return '60000';
        return undefined;
      });
      repository.count.mockResolvedValue(2);
      const before = Date.now();

      await expect(guard.isOverLimit(IP, EMAIL)).resolves.toBe(true);

      const windowStart = (countWheres(repository)[0].createdAt.value as Date).getTime();
      expect(windowStart).toBeGreaterThanOrEqual(before - 60000);
      expect(windowStart).toBeLessThanOrEqual(Date.now() - 60000);
    });

    it('falls back to the defaults when the env vars are not numbers', async () => {
      configService.get.mockReturnValue('not-a-number');
      repository.count.mockResolvedValue(4);
      const before = Date.now();

      await expect(guard.isOverLimit(IP, EMAIL)).resolves.toBe(false);

      const windowStart = (countWheres(repository)[0].createdAt.value as Date).getTime();
      expect(windowStart).toBeGreaterThanOrEqual(before - 900000);
      expect(windowStart).toBeLessThanOrEqual(Date.now() - 900000);
    });

    it('treats differently-cased and padded spellings of an email as the same email', async () => {
      await guard.isOverLimit(IP, 'Foo@X.com');
      await guard.isOverLimit(IP, ' foo@x.com ');

      const [, first, , second] = countWheres(repository);
      expect(first.emailHash).toBe(hashToken('foo@x.com'));
      expect(second.emailHash).toBe(first.emailHash);
    });

    it.each([
      ['precomposed acute accent', 'álice@example.com'],
      ['precomposed grave accent', 'àlice@example.com'],
      ['upper-case accented letter', 'ÁLICE@EXAMPLE.COM'],
      ['decomposed (combining) accent', 'álice@example.com'],
      ['several accents', 'âlïçé@éxamplé.com'],
      ['fullwidth letters and at sign', 'ａｌｉｃｅ＠example.com'],
      ['fullwidth upper-case letters', 'ＡＬＩＣＥ@example.com'],
      ['padded accented spelling', ' Álice@Example.com '],
    ])('counts a %s variant under the plain email key', async (_label, variant) => {
      await guard.isOverLimit(IP, variant);

      expect(countWheres(repository)[1].emailHash).toBe(hashToken('alice@example.com'));
    });
  });

  describe('record', () => {
    it('saves one row with the IP and the normalized email hash, never the plaintext email', async () => {
      await guard.record(IP, ' User@Example.com ');

      expect(repository.save).toHaveBeenCalledTimes(1);
      expect(repository.save).toHaveBeenCalledWith({ emailHash: hashToken(EMAIL), requestIp: IP });
      expect(JSON.stringify(repository.save.mock.calls)).not.toContain('xample.com');
    });

    it('records accented and fullwidth variants under the plain email hash', async () => {
      await guard.record(IP, 'Álice@example.com');
      await guard.record(IP, 'ａｌｉｃｅ@example.com');

      expect(repository.save).toHaveBeenNthCalledWith(1, { emailHash: hashToken('alice@example.com'), requestIp: IP });
      expect(repository.save).toHaveBeenNthCalledWith(2, { emailHash: hashToken('alice@example.com'), requestIp: IP });
    });
  });
});
