# Add the Pidgey config resolver
Create `backend/src/pidgey/pidgey.config.ts` with:

- `export interface PidgeyConfig { baseUrl: string; token: string; timeoutMs: number; maxRetries: number; }`
- `export function buildPidgeyConfig(configService: ConfigService, mailConfig: MailConfig): PidgeyConfig | null`

Behaviour:
1. If `!mailConfig.enabled || mailConfig.method !== 'pidgey'`, return `null` **before** any `configService.get` call.
2. Read and trim the four variables with `readTrimmed`.
3. Collect the invalid names in table order:
   - `CITADEL_PLACEHOLDER_PIDGEY_BASE_URL`: required. Parse it with `new URL()` inside a try/catch. It is valid only when all of these hold:
     - `protocol === 'https:'`;
     - `hostname` is non-empty;
     - `username` and `password` are both empty;
     - `search` and `hash` are both empty.
     
     A path prefix is allowed. Store the trimmed value as given; do not normalise it.
   - `CITADEL_PLACEHOLDER_PIDGEY_TOKEN`: required and non-blank after trimming.
   - `CITADEL_PLACEHOLDER_PIDGEY_TIMEOUT_MS`: blank means the default `10000`. Otherwise it must match `^\d+$` and be `> 0`.
   - `CITADEL_PLACEHOLDER_PIDGEY_MAX_RETRIES`: blank means the default `1`. Otherwise it must match `^\d+$` and be between `0` and `5` inclusive.
4. Call `throwIfInvalid(true, invalid)`. The message names variables only, never values.
5. Return `Object.freeze({ baseUrl, token, timeoutMs, maxRetries })`.

Keep the private validators (a URL check and a strict-integer parser) small and documented with JSDoc, following `mail.config.ts`. Put the defaults in named constants. Never log anything.

## Files to Change
- `backend/src/pidgey/pidgey.config.ts` — new file: the resolver, `PidgeyConfig` and private validators.
