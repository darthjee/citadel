/**
 * Explicit cache class every backend route must declare (via `@CachePolicy()`), driving Tent's
 * cache opt-in/opt-out headers (`X-Cache-Allow`/`X-Skip-Cache`) and the browser-facing
 * `Cache-Control` header. See `docs/agents/architecture/caching.md`.
 */
export enum CacheClass {
  /** Shared-cacheable by Tent; the only class Navi may warm. */
  Public = 'public',
  /** Per-caller data; cached per caller by the proxy (keyed on the access token), never warmed. */
  UserScoped = 'user-scoped',
  /** Auth, tokens, admin, and operational (health/readiness) responses. */
  Never = 'never',
}

// The cache opt-in: Tent's `default_proxy` rule (`proxy/*_configuration/rules/backend.php`,
// `require_cache_header`) only stores a 2xx response that carries this header. Sent on `public`
// and `user-scoped` GETs only; the proxy keys each entry per caller (access token + query).
// See `docs/agents/architecture/proxy.md`.
export const CACHE_ALLOW_HEADER = 'X-Cache-Allow';

// The explicit opt-out: Tent's `skip_cache_header` in the same `default_proxy` rule
// (`proxy/*_configuration/rules/backend.php`), checked on the request and on the response. Sent on
// everything that must not be stored: `never` routes, HEAD and every write. When a response carries
// both headers, this one wins over `X-Cache-Allow`. See `docs/agents/architecture/caching.md`.
export const SKIP_CACHE_HEADER = 'X-Skip-Cache';

// Mirrors Tent's `CacheStalenessMiddleware` `maxAgeSeconds`, so browsers never hold a `public`
// response longer than the proxy considers it fresh.
export const PUBLIC_MAX_AGE_SECONDS = 10;
