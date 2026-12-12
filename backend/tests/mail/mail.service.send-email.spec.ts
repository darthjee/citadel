import {
  buildMailService,
  disabledConfig,
  enabledConfig,
  validParams,
} from './support/mail-service.js';
import { NativeEmailMethod } from '../../src/mail/mail.method.js';

describe('MailService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('sendEmail', () => {
    describe('when enabled and the delivery succeeds', () => {
      it('calls the resolved method once with the message fields and returns a sent result', async () => {
        const { service, deliver } = buildMailService(enabledConfig);
        deliver.mockResolvedValue({ messageId: 'abc' });

        const result = await service.sendEmail({ ...validParams });

        expect(deliver).toHaveBeenCalledTimes(1);
        expect(deliver).toHaveBeenCalledWith({
          from: 'no-reply@citadel-placeholder.local',
          to: 'user@example.com',
          subject: 'Subject line',
          text: 'PLAIN_BODY_SECRET',
          html: '<p>HTML_BODY_SECRET</p>',
        });
        expect(result).toEqual({ status: 'sent', method: 'native', messageId: 'abc' });
      });

      it('falls back to the configured from address when params omit it', async () => {
        const { service, deliver } = buildMailService(enabledConfig);
        deliver.mockResolvedValue({ messageId: 'abc' });

        await service.sendEmail({ ...validParams });

        expect(deliver).toHaveBeenCalledWith(expect.objectContaining({ from: 'no-reply@citadel-placeholder.local' }));
      });
    });

    describe('when delivery rejects', () => {
      it('rejects with the same error and logs the method without leaking the bodies', async () => {
        const error = new Error('transport exploded');
        const { service, deliver, logger } = buildMailService(enabledConfig);
        deliver.mockRejectedValue(error);

        await expect(service.sendEmail({ ...validParams })).rejects.toBe(error);

        expect(logger.error).toHaveBeenCalledTimes(1);
        const [, attrs] = logger.error.mock.calls[0] as [string, Record<string, unknown>];
        expect(attrs.reason).toBe('transport exploded');
        expect(attrs.method).toBe('native');
        expect(JSON.stringify(attrs)).not.toContain('PLAIN_BODY_SECRET');
        expect(JSON.stringify(attrs)).not.toContain('HTML_BODY_SECRET');
        expect(attrs.reason).not.toContain('Error:');
      });
    });

    describe('when the recipient is rejected', () => {
      it('propagates the rejection naming the rejected recipient', async () => {
        const { service, deliver } = buildMailService(enabledConfig);
        deliver.mockRejectedValue(new Error('mail: recipient rejected: u***@example.com'));

        await expect(service.sendEmail({ ...validParams })).rejects.toThrow(
          'mail: recipient rejected: u***@example.com',
        );
      });
    });

    describe('when the to field is blank', () => {
      it.each([['empty', ''], ['whitespace', '   ']])('rejects without calling deliver (%s)', async (_label, to) => {
        const { service, deliver, logger } = buildMailService(enabledConfig);

        await expect(service.sendEmail({ ...validParams, to })).rejects.toThrow("mail: 'to' is required");
        expect(deliver).not.toHaveBeenCalled();
        expect(logger.debug).toHaveBeenCalledWith(
          'email enabled; sending',
          expect.objectContaining({ to: '***' }),
        );
      });
    });

    describe('when there are several recipients', () => {
      it('logs one masked entry per recipient on the debug and failure lines', async () => {
        const { service, deliver, logger } = buildMailService(enabledConfig);
        deliver.mockRejectedValue(new Error('boom'));

        await expect(service.sendEmail({ ...validParams, to: 'a@x.com, b@y.com' })).rejects.toThrow('boom');

        expect(logger.debug).toHaveBeenCalledWith(
          'email enabled; sending',
          expect.objectContaining({ to: 'a***@x.com, b***@y.com' }),
        );
        expect(logger.error).toHaveBeenCalledWith(
          'mail send failed',
          expect.objectContaining({ to: 'a***@x.com, b***@y.com' }),
        );
        expect(deliver).toHaveBeenCalledWith(expect.objectContaining({ to: 'a@x.com, b@y.com' }));
      });
    });

    describe('when a header field contains a newline', () => {
      it('rejects via the header-injection guard without calling deliver', async () => {
        const { service, deliver } = buildMailService(enabledConfig);

        await expect(
          service.sendEmail({ ...validParams, subject: 'Hi\nBcc: evil@example.com' }),
        ).rejects.toThrow('mail: header field contains a newline');
        expect(deliver).not.toHaveBeenCalled();
      });
    });
  });

  describe('overriding to a registered but unconfigured method', () => {
    const unconfiguredMethods = { native: new NativeEmailMethod(null) };

    it('rejects with "mail: native method is not configured" when email is enabled', async () => {
      const { service, logger } = buildMailService({ ...enabledConfig, method: 'fake' }, unconfiguredMethods);

      await expect(service.sendEmail({ ...validParams, method: 'native' }))
        .rejects.toThrow('mail: native method is not configured');
      expect(logger.error).toHaveBeenCalledWith('mail send failed', expect.objectContaining({
        method: 'native',
        reason: 'mail: native method is not configured',
      }));
    });

    it('is skipped with no error when email is disabled', async () => {
      const { service } = buildMailService({ ...disabledConfig, method: 'fake' }, unconfiguredMethods);

      await expect(service.sendEmail({ ...validParams, method: 'native' }))
        .resolves.toEqual({ status: 'skipped', method: 'native' });
    });
  });
});
