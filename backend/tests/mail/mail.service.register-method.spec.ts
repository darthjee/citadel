import { buildMailService, enabledConfig, validParams } from './support/mail-service.js';

describe('MailService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('registerMethod', () => {
    it('adds a method that sendEmail can then use', async () => {
      const fakeDeliver = jest.fn().mockResolvedValue({ messageId: 'fake-id' });
      const { service } = buildMailService(enabledConfig);

      service.registerMethod('fake' as never, { deliver: fakeDeliver });
      const result = await service.sendEmail({ ...validParams, method: 'fake' });

      expect(fakeDeliver).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ status: 'sent', method: 'fake', messageId: 'fake-id' });
    });

    it('throws when the name is already registered', () => {
      const { service } = buildMailService(enabledConfig);

      expect(() => service.registerMethod('native', { deliver: jest.fn() }))
        .toThrow('mail: method already registered: native');
    });

    it('throws on a duplicate registration of an added method', () => {
      const { service } = buildMailService(enabledConfig);

      service.registerMethod('fake' as never, { deliver: jest.fn() });

      expect(() => service.registerMethod('fake' as never, { deliver: jest.fn() }))
        .toThrow('mail: method already registered: fake');
    });
  });
});
