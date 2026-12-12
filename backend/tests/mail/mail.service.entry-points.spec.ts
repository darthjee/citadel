import {
  buildMailService,
  disabledConfig,
  enabledConfig,
  entryPoints,
} from './support/mail-service.js';

describe('MailService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe.each(entryPoints)('$name', ({ call, sentSubject, sendLogAttr, skipLogAttr }) => {
    describe('when enabled and the delivery succeeds', () => {
      it('uses the per-call method when params provide one', async () => {
        const deliver = jest.fn().mockResolvedValue({ messageId: 'abc' });
        const otherDeliver = jest.fn().mockResolvedValue({ messageId: 'xyz' });
        const { service } = buildMailService(enabledConfig, {
          native: { deliver },
          other: { deliver: otherDeliver },
        });

        const result = await call(service, { method: 'other' });

        expect(deliver).not.toHaveBeenCalled();
        expect(otherDeliver).toHaveBeenCalledTimes(1);
        expect(result).toEqual({ status: 'sent', method: 'other', messageId: 'xyz' });
      });

      it('uses an explicit from address when params provide one', async () => {
        const { service, deliver } = buildMailService(enabledConfig);
        deliver.mockResolvedValue({ messageId: 'abc' });

        await call(service, { from: 'alerts@citadel-placeholder.local' });

        expect(deliver).toHaveBeenCalledWith(expect.objectContaining({ from: 'alerts@citadel-placeholder.local' }));
      });

      it('logs a debug line confirming the enabled flag check passed before sending', async () => {
        const { service, deliver, logger } = buildMailService(enabledConfig);
        deliver.mockResolvedValue({ messageId: 'abc' });

        await call(service);

        expect(logger.debug).toHaveBeenCalledWith(
          'email enabled; sending',
          expect.objectContaining({
            context: 'MailService',
            to: 'u***@example.com',
            ...sendLogAttr,
            method: 'native',
          }),
        );
        const [, attrs] = logger.debug.mock.calls[0] as [string, Record<string, unknown>];
        expect(attrs).not.toHaveProperty('subject');
        expect(JSON.stringify(attrs)).not.toContain('user@example.com');
        expect(JSON.stringify(attrs)).not.toContain(sentSubject);
        expect(logger.info).not.toHaveBeenCalled();
        expect(logger.warn).not.toHaveBeenCalled();
      });
    });

    describe('when email is disabled', () => {
      it('skips the send, logs a debug line carrying the method and never touches a method', async () => {
        const { service, deliver, logger } = buildMailService(disabledConfig);

        const result = await call(service);

        expect(result).toEqual({ status: 'skipped', method: 'native' });
        expect(deliver).not.toHaveBeenCalled();
        expect(logger.debug).toHaveBeenCalledWith(
          'email disabled; skipping send',
          expect.objectContaining({
            context: 'MailService',
            to: 'u***@example.com',
            ...skipLogAttr,
            method: 'native',
          }),
        );
        const [, attrs] = logger.debug.mock.calls[0] as [string, Record<string, unknown>];
        expect(attrs).not.toHaveProperty('subject');
        expect(JSON.stringify(attrs)).not.toContain('user@example.com');
        expect(JSON.stringify(attrs)).not.toContain(sentSubject);
      });

      it('still throws for an unknown method even though nothing else would happen', async () => {
        const { service, deliver } = buildMailService(disabledConfig);

        await expect(call(service, { method: 'carrier-pigeon' })).rejects.toThrow(
          'mail: unknown method: carrier-pigeon',
        );
        expect(deliver).not.toHaveBeenCalled();
      });
    });

    describe('when the method is unknown', () => {
      it('rejects before any delivery attempt', async () => {
        const { service, deliver } = buildMailService(enabledConfig);

        await expect(call(service, { method: 'carrier-pigeon' })).rejects.toThrow(
          'mail: unknown method: carrier-pigeon',
        );
        expect(deliver).not.toHaveBeenCalled();
      });
    });

    describe('when delivery fails', () => {
      it('does not leak the bodies into the failure log', async () => {
        const { service, deliver, logger } = buildMailService(enabledConfig);
        deliver.mockRejectedValue(new Error('boom'));

        await expect(call(service)).rejects.toThrow('boom');

        const [, attrs] = logger.error.mock.calls[0] as [string, Record<string, unknown>];
        expect(JSON.stringify(attrs)).not.toContain('PLAIN_BODY_SECRET');
        expect(JSON.stringify(attrs)).not.toContain('HTML_BODY_SECRET');
      });

      it('logs the masked recipient and correlation without the subject or raw address', async () => {
        const error = new Error('boom');
        const { service, deliver, logger } = buildMailService(enabledConfig);
        deliver.mockRejectedValue(error);

        await expect(call(service)).rejects.toBe(error);

        const [message, attrs] = logger.error.mock.calls[0] as [string, Record<string, unknown>];
        expect(message).toBe('mail send failed');
        expect(attrs).toEqual({
          context: 'MailService',
          to: 'u***@example.com',
          ...sendLogAttr,
          method: 'native',
          reason: 'boom',
        });
        expect(attrs).not.toHaveProperty('subject');
        expect(JSON.stringify(attrs)).not.toContain('user@example.com');
        expect(JSON.stringify(attrs)).not.toContain(sentSubject);
      });

      it('stringifies a non-Error rejection for the failure log', async () => {
        const { service, deliver, logger } = buildMailService(enabledConfig);
        deliver.mockRejectedValue('plain string failure');

        await expect(call(service)).rejects.toBe('plain string failure');

        const [, attrs] = logger.error.mock.calls[0] as [string, Record<string, unknown>];
        expect(attrs.reason).toBe('plain string failure');
      });
    });
  });
});
