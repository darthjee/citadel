# Plan: Reduce the size of proxy lib files

Issue: [77-reduce-the-size-of-proxy-lib-files.md](../../issues/77-reduce-the-size-of-proxy-lib-files.md)

## Overview

Behaviour-preserving refactor of `PrivateCacheGcMiddleware` (385 lines) and `CacheInvalidateHeaderMiddleware` (308 lines): five focused `Tent\Cache` helpers are extracted into `proxy/extension/lib/cache/`, the duplicated cache-folder traversal is unified, and both middlewares end at 260 lines or fewer. Every existing spec and support file passes unmodified. The work is entirely inside the proxy agent's scope, plus the proxy architecture doc.

See [proxy.md](proxy.md) for the full plan.
