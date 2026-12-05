import { buildMailService, disabledConfig, enabledConfig } from './support/mail-service.js';

describe('MailService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('onApplicationBootstrap', () => {
    it.each([
      ['enabled', enabledConfig],
      ['disabled', disabledConfig],
    ])('passes when the configured method is registered (%s)', (_label, config) => {
      expect(() => buildMailService(config).service.onApplicationBootstrap()).not.toThrow();
    });

    it.each([
      ['enabled', enabledConfig],
      ['disabled', disabledConfig],
    ])('throws when the configured method is not registered (%s)', (_label, config) => {
      const { service } = buildMailService({ ...config, method: 'fake' });

      expect(() => service.onApplicationBootstrap())
        .toThrow('mail: configured method is not registered: fake');
    });
  });
});
