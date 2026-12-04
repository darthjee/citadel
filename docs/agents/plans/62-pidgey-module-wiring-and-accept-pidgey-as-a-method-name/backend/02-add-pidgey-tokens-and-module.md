# Add the Pidgey tokens and module

1. `pidgey.tokens.ts`: `PIDGEY_CONFIG`, `PIDGEY_CLIENT`, `PIDGEY_EMAIL_METHOD` string tokens, mirroring `mail.tokens.ts` (so consumers can inject without importing the module).
2. `pidgey.module.ts`:
   - `buildPidgeyClientOptions(config: PidgeyConfig): PidgeyClientOptions` — pure, returns exactly `{ token, baseUrl, timeoutMs, maxRetries }`; never sets `allowInsecureHttp` or `retryAmbiguous`.
   - `createPidgeyClient(config: PidgeyConfig | null): Pick<PidgeyClient, 'send'> | null` — `null` for `null`, else `new PidgeyClient(buildPidgeyClientOptions(config))`. This is the only place `PidgeyClient` is constructed.
   - `@Module({ imports: [MailModule], providers: [...], })` with no `exports`:
     - `PIDGEY_CONFIG`: `inject: [ConfigService, MAIL_CONFIG]`, calls `buildPidgeyConfig(configService, mailConfig)`.
     - `PIDGEY_CLIENT`: `inject: [PIDGEY_CONFIG]`, `useFactory: createPidgeyClient`.
     - `PIDGEY_EMAIL_METHOD`: `inject: [PIDGEY_CLIENT]`, `useFactory: (client) => new PidgeyEmailMethod(client)`.
   - `PidgeyModule implements OnModuleInit`, injecting `MailService`, `PIDGEY_EMAIL_METHOD` and `LoggerService`. `onModuleInit` calls `mailService.registerMethod('pidgey', method)` inside `try`/`catch`; on failure it emits one `logger.error('pidgey method registration failed', { context: 'PidgeyModule', reason })` with `reason` the caught error's message, and does not rethrow. It registers in every boot state that reaches initialization, including email disabled.
   - Docblocks in the repo's JSDoc style; the empty-class ESLint disable comment pattern used by `MailModule` does not apply since the class has a method.

## Files to Change
- `backend/src/pidgey/pidgey.tokens.ts` — new.
- `backend/src/pidgey/pidgey.module.ts` — new.
