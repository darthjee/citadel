# Update the proxy architecture doc

Document the new classes and the size ceiling for extension code, in a separate commit from the refactor.

- In "Custom extension code", add one bullet per helper, after the existing `lib/cache/` entries:
  - `CacheFolderWalker` — the shared cache-folder walk (no dot entries, no symbolic links) used by the invalidation and GC middlewares.
  - `GcRunBudget` / `PrivateEntryRemover` — run budget and expiry rule of `PrivateCacheGcMiddleware`.
  - `InvalidationPath` / `InvalidationTargets` — path validation and target expansion of `CacheInvalidateHeaderMiddleware`.
- In "Coding style" (or next to the tests' size ceiling), state that files under `proxy/extension/lib` follow the same 300-line ceiling, as a review criterion (automation tracked in #80).
- Leave `docs/agents/architecture/caching.md` untouched: no behaviour changes.

## Files to Change

- `docs/agents/architecture/proxy.md` — class list and `lib/` size ceiling.
