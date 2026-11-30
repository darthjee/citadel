# Caching and backend docs

Make the docs describe the shipped opt-in, per-caller model. `proxy.md` belongs to the proxy plan
and `cache-warmer.md` to the cache plan.

1. `docs/agents/architecture/caching.md`: rewrite to the opt-in model.
   - The class → header table, matching the main plan's shared contract (including HEAD and the
     transitional `X-Skip-Cache`).
   - Per-caller keys (`private_` + `sha256(token|query)`), and the shared key for cookieless
     requests.
   - Invalidation semantics. `X-Cache-Invalidate` is cleared for every caller, and invalidating a
     personal path is **global**: one user's personal `todo` write clears every user's personal
     `todo` entries. Explain why `CacheCleanupMiddleware` (request phase) and `X-Cache-Invalidate`
     (response phase, which closes the concurrent re-cache race) are both kept.
   - GC (orphaned entries after token rotation, 1200 s ≥ token TTL).
   - Known limit: a revoked session with an unexpired token keeps reading its own cached entries
     until the token's `exp` (≤ 15 min), because a stale refresh that gets a `401` doesn't evict
     (darthjee/tent#306).
   - Writes outside HTTP: one stale read after 10 s, then a refresh.
   - The token-refresh miss, and the modest hit-rate expectations.
   - Why `Cache-Control: private, no-store` doesn't conflict with proxy storage.
   - The fail-closed invalidation coverage rule and `organizationMembershipInvalidation`.
   - Replace the "Future" section with a pointer to #43 (dropping the transitional header).
2. `docs/agents/flow.md`: replace "Per-user cache (upcoming)" with the shipped model (declare
   `@CachePolicy(CacheClass.UserScoped)`, declare the write's invalidation, never warmed). Fix the
   anchor if other docs link to it: `cache-warmer.md` links `flow.md#per-user-cache-upcoming`, so
   coordinate with the cache plan.
3. `docs/agents/specs/orgs/caching.md`: correct every `CacheTokenService` mention (lines ~38, 56,
   157, 194). The proxy's `AccessTokenRequestHasher` derives the per-caller key from the
   `access_token` cookie.
4. Remove or correct `CacheTokenService` references in `docs/agents/specs/orgs/code-sample-backend.md`,
   `docs/agents/architecture/backend.md`, `docs/agents/architecture/security.md` and
   `docs/agents/environment-variables.md`. For the last one: the `CITADEL_PLACEHOLDER_SECRET_KEY`
   row no longer "derives the HMAC cache token". Also mention the GC pairing on the
   `CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS` row.

## Files to Change

- `docs/agents/architecture/caching.md`: rewrite to the opt-in, per-caller model.
- `docs/agents/flow.md`: replace "Per-user cache (upcoming)".
- `docs/agents/specs/orgs/caching.md`: `CacheTokenService` → proxy hasher.
- `docs/agents/specs/orgs/code-sample-backend.md`: `CacheTokenService` references.
- `docs/agents/architecture/backend.md`: `CacheTokenService` references.
- `docs/agents/architecture/security.md`: `CacheTokenService` references; per-caller cache leak
  surface.
- `docs/agents/environment-variables.md`: secret-key and TTL rows.
