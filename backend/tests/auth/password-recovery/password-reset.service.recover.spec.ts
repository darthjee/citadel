import { PasswordResetService } from '../../../src/auth/password-recovery/password-reset.service.js';
import { deniedUserRow, pendingUserRow, userRow } from '../../support/auth/fixtures/auth-fixtures.js';
import {
  buildPasswordResetService,
  flushDeferred,
  PasswordResetServiceHarness,
} from '../../support/auth/services/password-reset-service.js';

const IP = '203.0.113.1';

describe('PasswordResetService', () => {
  let service: PasswordResetService;
  let mocks: PasswordResetServiceHarness;

  beforeEach(() => {
    ({ service, mocks } = buildPasswordResetService());
  });

  describe('recover', () => {
    const user = userRow();

    it('logs that a password recovery was requested', async () => {
      mocks.userRepository.findOneBy.mockResolvedValue(null);

      await service.recover({ email: 'nobody@example.com' }, IP);

      expect(mocks.logger.info).toHaveBeenCalledWith('password recovery requested', {
        context: 'PasswordResetService',
      });
    });

    describe('when the caller is over the throttle limit', () => {
      beforeEach(() => {
        mocks.abuseGuard.isOverLimit.mockResolvedValue(true);
        mocks.userRepository.findOneBy.mockResolvedValue(user);
      });

      it('still resolves', async () => {
        await expect(service.recover({ email: 'darthjee@example.com' }, IP)).resolves.toBeUndefined();
      });

      it('does not look up the user, record a row, save a token or emit an event', async () => {
        await service.recover({ email: 'darthjee@example.com' }, IP);
        await flushDeferred();

        expect(mocks.userRepository.findOneBy).not.toHaveBeenCalled();
        expect(mocks.abuseGuard.record).not.toHaveBeenCalled();
        expect(mocks.passwordResetTokenRepository.save).not.toHaveBeenCalled();
        expect(mocks.eventEmitter.emit).not.toHaveBeenCalled();
      });

      it('logs that the recovery was throttled, without the email', async () => {
        await service.recover({ email: 'darthjee@example.com' }, IP);

        expect(mocks.logger.info.mock.calls).toEqual([
          ['password recovery requested', { context: 'PasswordResetService' }],
          ['password recovery throttled', { context: 'PasswordResetService' }],
        ]);
      });
    });

    describe('when the caller is under the throttle limit', () => {
      it.each([
        ['a known', user],
        ['an unknown', null],
      ])('records exactly one request for %s email', async (_label, found) => {
        mocks.userRepository.findOneBy.mockResolvedValue(found);

        await service.recover({ email: 'darthjee@example.com' }, IP);

        expect(mocks.abuseGuard.isOverLimit).toHaveBeenCalledWith(IP, 'darthjee@example.com');
        expect(mocks.abuseGuard.record).toHaveBeenCalledTimes(1);
        expect(mocks.abuseGuard.record).toHaveBeenCalledWith(IP, 'darthjee@example.com');
      });

      it('consults the throttle and records the request before looking up the user', async () => {
        mocks.userRepository.findOneBy.mockResolvedValue(null);

        await service.recover({ email: 'nobody@example.com' }, IP);

        const [checkOrder] = mocks.abuseGuard.isOverLimit.mock.invocationCallOrder;
        const [recordOrder] = mocks.abuseGuard.record.mock.invocationCallOrder;
        const [lookupOrder] = mocks.userRepository.findOneBy.mock.invocationCallOrder;
        expect(checkOrder).toBeLessThan(recordOrder);
        expect(recordOrder).toBeLessThan(lookupOrder);
      });
    });

    describe('when the email matches an account', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(user);
      });

      it('creates a password-reset token hashed for that user', async () => {
        await service.recover({ email: 'darthjee@example.com' }, IP);
        await flushDeferred();

        expect(mocks.passwordResetTokenRepository.save).toHaveBeenCalledWith(
          expect.objectContaining({ userId: 1, tokenHash: expect.any(String), usedAt: null }),
        );
      });

      it('emits a password-recovery.requested event with the reset URL', async () => {
        await service.recover({ email: 'darthjee@example.com' }, IP);
        await flushDeferred();

        expect(mocks.eventEmitter.emit).toHaveBeenCalledWith(
          'password-recovery.requested',
          expect.objectContaining({
            userId: 1,
            token: expect.any(String),
            resetUrl: expect.stringMatching(/^http:\/\/localhost:3000\/#\/recover-password\?token=.+$/),
            email: 'darthjee@example.com',
          }),
        );
      });

      it('never persists the plaintext token', async () => {
        await service.recover({ email: 'darthjee@example.com' }, IP);
        await flushDeferred();

        const savedTokenHash = mocks.passwordResetTokenRepository.save.mock.calls[0][0].tokenHash;
        const emittedToken = mocks.eventEmitter.emit.mock.calls[0][1].token;

        expect(savedTokenHash).not.toBe(emittedToken);
      });

      it('logs that the recovery user was found', async () => {
        await service.recover({ email: 'darthjee@example.com' }, IP);

        expect(mocks.logger.info).toHaveBeenCalledWith('password recovery user found', {
          context: 'PasswordResetService',
          email: 'darthjee@example.com',
          userId: 1,
        });
      });

      it('issues no token and emits no event before recover() resolves', async () => {
        await service.recover({ email: 'darthjee@example.com' }, IP);

        expect(mocks.passwordResetTokenRepository.create).not.toHaveBeenCalled();
        expect(mocks.passwordResetTokenRepository.save).not.toHaveBeenCalled();
        expect(mocks.eventEmitter.emit).not.toHaveBeenCalled();

        await flushDeferred();
      });

      it('resolves even when the token insert never completes', async () => {
        mocks.passwordResetTokenRepository.save.mockReturnValue(new Promise(() => {}));

        await expect(service.recover({ email: 'darthjee@example.com' }, IP)).resolves.toBeUndefined();

        await flushDeferred();

        expect(mocks.passwordResetTokenRepository.save).toHaveBeenCalledTimes(1);
        expect(mocks.eventEmitter.emit).not.toHaveBeenCalled();
      });

      describe('and the token insert fails', () => {
        beforeEach(() => {
          mocks.passwordResetTokenRepository.save.mockRejectedValue(new Error('insert failed'));
        });

        it('still resolves to undefined', async () => {
          await expect(service.recover({ email: 'darthjee@example.com' }, IP)).resolves.toBeUndefined();

          await flushDeferred();
        });

        it('logs the failure with the user id and reason only', async () => {
          await service.recover({ email: 'darthjee@example.com' }, IP);
          await flushDeferred();

          expect(mocks.logger.error).toHaveBeenCalledWith('password recovery token not issued', {
            context: 'PasswordResetService',
            userId: 1,
            reason: 'insert failed',
          });
        });

        it('emits no event', async () => {
          await service.recover({ email: 'darthjee@example.com' }, IP);
          await flushDeferred();

          expect(mocks.eventEmitter.emit).not.toHaveBeenCalled();
        });
      });

      describe('and the deferred task throws a non-Error value', () => {
        it('logs its string form as the reason', async () => {
          mocks.passwordResetTokenRepository.save.mockRejectedValue('boom');

          await service.recover({ email: 'darthjee@example.com' }, IP);
          await flushDeferred();

          expect(mocks.logger.error).toHaveBeenCalledWith('password recovery token not issued', {
            context: 'PasswordResetService',
            userId: 1,
            reason: 'boom',
          });
        });
      });
    });

    describe('when the email does not match an account', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(null);
      });

      it('resolves without throwing', async () => {
        await expect(service.recover({ email: 'nobody@example.com' }, IP)).resolves.toBeUndefined();
      });

      it('creates no password-reset token', async () => {
        await service.recover({ email: 'nobody@example.com' }, IP);
        await flushDeferred();

        expect(mocks.passwordResetTokenRepository.save).not.toHaveBeenCalled();
      });

      it('emits no event', async () => {
        await service.recover({ email: 'nobody@example.com' }, IP);
        await flushDeferred();

        expect(mocks.eventEmitter.emit).not.toHaveBeenCalled();
      });

      it('logs that the recovery user was not found', async () => {
        await service.recover({ email: 'nobody@example.com' }, IP);

        expect(mocks.logger.info).toHaveBeenCalledWith('password recovery user not found', {
          context: 'PasswordResetService',
          email: 'nobody@example.com',
        });
      });
    });

    describe('when the email matches a pending account', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(pendingUserRow());
      });

      it('creates a token and emits the event, like for an approved account', async () => {
        await service.recover({ email: 'darthjee@example.com' }, IP);
        await flushDeferred();

        expect(mocks.passwordResetTokenRepository.save).toHaveBeenCalledTimes(1);
        expect(mocks.eventEmitter.emit).toHaveBeenCalledWith('password-recovery.requested', expect.anything());
      });
    });

    describe('when the email matches a denied account', () => {
      beforeEach(() => {
        mocks.userRepository.findOneBy.mockResolvedValue(deniedUserRow());
      });

      it('resolves without throwing', async () => {
        await expect(service.recover({ email: 'darthjee@example.com' }, IP)).resolves.toBeUndefined();
      });

      it('creates no password-reset token and emits no event', async () => {
        await service.recover({ email: 'darthjee@example.com' }, IP);
        await flushDeferred();

        expect(mocks.passwordResetTokenRepository.save).not.toHaveBeenCalled();
        expect(mocks.eventEmitter.emit).not.toHaveBeenCalled();
      });

      it('logs exactly what an unknown email logs', async () => {
        await service.recover({ email: 'darthjee@example.com' }, IP);

        expect(mocks.logger.info.mock.calls).toEqual([
          ['password recovery requested', { context: 'PasswordResetService' }],
          ['password recovery user not found', { context: 'PasswordResetService', email: 'darthjee@example.com' }],
        ]);
      });
    });
  });
});
