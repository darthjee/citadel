import type { MailConfig } from '../../../src/mail/mail.config.js';
import { MailService } from '../../../src/mail/mail.service.js';
import type { SendEmailResult } from '../../../src/mail/mail.service.js';

export const enabledConfig: MailConfig = Object.freeze({
  enabled: true,
  from: 'no-reply@citadel-placeholder.local',
  transport: Object.freeze({
    host: 'smtp.example.com',
    port: 587,
    secure: false,
    requireTLS: true,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 10000,
  }),
  method: 'native',
});

export const disabledConfig: MailConfig = Object.freeze({
  enabled: false,
  from: '',
  transport: null,
  method: 'native',
});

export const validParams = {
  to: 'user@example.com',
  subject: 'Subject line',
  body: 'PLAIN_BODY_SECRET',
  html: '<p>HTML_BODY_SECRET</p>',
};

export const templates = Object.freeze({
  welcome: Object.freeze({
    subject: 'Hi {{name}}',
    text: 'Body {{name}} PLAIN_BODY_SECRET',
    html: '<p>{{name}} HTML_BODY_SECRET</p>',
  }),
});

export const templateParams = {
  to: 'user@example.com',
  template: 'welcome',
  variables: { name: 'Sam' },
};

export type EntryPoint = {
  name: string;
  call: (service: MailService, overrides?: Record<string, unknown>) => Promise<SendEmailResult>;
  sentSubject: string;
  sendLogAttr: Record<string, string>;
  skipLogAttr: Record<string, string>;
};

export const entryPoints: EntryPoint[] = [
  {
    name: 'sendEmail',
    call: (service, overrides = {}) => service.sendEmail({ ...validParams, ...overrides }),
    sentSubject: 'Subject line',
    sendLogAttr: {},
    skipLogAttr: {},
  },
  {
    name: 'sendEmailTemplate',
    call: (service, overrides = {}) => service.sendEmailTemplate({ ...templateParams, ...overrides }),
    sentSubject: 'Hi Sam',
    sendLogAttr: { template: 'welcome' },
    skipLogAttr: { template: 'welcome' },
  },
];

export type MailServiceLogger = {
  debug: jest.Mock;
  info: jest.Mock;
  warn: jest.Mock;
  error: jest.Mock;
};

export type BuiltMailService = {
  service: MailService;
  deliver: jest.Mock;
  methods: { native: { deliver: jest.Mock } };
  logger: MailServiceLogger;
};

/**
 * Builds a `MailService` wired with fresh `jest.fn()` doubles.
 *
 * Each call creates its own `deliver`, `methods` and `logger` mocks, so specs
 * stay isolated without sharing hooks.
 *
 * @param config - the mail configuration the service is constructed with.
 * @param methodsOverride - overrides the default `{ native: { deliver } }` method registry.
 * @param templatesOverride - overrides the shared `templates` fixture.
 * @returns the service together with the `deliver`, `methods` and `logger` doubles.
 */
export const buildMailService = (
  config: MailConfig,
  methodsOverride?: unknown,
  templatesOverride: unknown = templates,
): BuiltMailService => {
  const deliver = jest.fn();
  const defaultMethods = { native: { deliver } };
  const logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
  const service = new MailService(
    config,
    (methodsOverride ?? defaultMethods) as never,
    templatesOverride as never,
    logger as never,
  );

  return { service, deliver, methods: defaultMethods, logger };
};
