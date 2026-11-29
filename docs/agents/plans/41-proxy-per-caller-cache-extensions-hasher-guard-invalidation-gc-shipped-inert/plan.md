# Plan: Proxy: per-caller cache extensions (hasher, guard, invalidation, GC), shipped inert

Issue: [41-proxy-per-caller-cache-extensions-hasher-guard-invalidation-gc-shipped-inert.md](../../issues/41-proxy-per-caller-cache-extensions-hasher-guard-invalidation-gc-shipped-inert.md)

## Overview

Add five PHP classes under `proxy/extension/lib/`, each with PHPUnit tests:

- a shared `access_token` cookie/JWT parser;
- a per-caller request hasher;
- a cache guard that calls `ProcessingRequest::skipCache()` (Tent ≥ 1.3.0);
- an `X-Cache-Invalidate` response middleware, deleting through Tent's `CacheDirCleaner::cleanPath()`;
- a bounded probabilistic GC for `private_*` entries, deleting through Tent's `SafeRemover`.

There is no delete helper of our own: Tent 1.4.0 already ships a tolerant, atomic one.

All are loaded by `loader.php`, and no rule uses them yet. The proxy agent owns all the work. The
security agent reviews the result (read-only).

See [proxy.md](proxy.md) for the full plan.
