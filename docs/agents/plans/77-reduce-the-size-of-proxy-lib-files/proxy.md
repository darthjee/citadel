# Proxy Plan: Reduce the size of proxy lib files

Main plan: [plan.md](plan.md)

## Overview

Extract five helpers into `proxy/extension/lib/cache/` (namespace `Tent\Cache`), rewire the two oversized middlewares onto them without changing any observable behaviour, give each helper its own spec under `proxy/extension/tests/cache/`, and document the new classes and the 300-line ceiling for `lib/` in `docs/agents/architecture/proxy.md`.

## Context

- Both middlewares build the same recursive cache-folder iterator (dot entries and links neither listed nor entered, `SELF_FIRST` + `CATCH_GET_CHILD`), differing only in the entry predicate.
- The `createIterator()` protected seam is overridden by `tests/support/VanishingGcMiddleware.php` and `tests/support/VanishingInvalidationMiddleware.php`; every walk must keep going through it.
- `tests/middlewares/private_cache_gc/BuildTest.php` reads the private properties `location`, `probability`, `maxAgeSeconds`, `maxFiles`, `maxMilliseconds` by reflection; they stay on the middleware.
- `tests/middlewares/private_cache_gc/BudgetTest.php` drives a sequenced fake clock (one reading at start, then one before each yielded entry, folders included); the number and order of clock readings must not change.
- `proxy/extension/loader.php` loads classes with explicit `require_once`; there is no autoloader.
- PHP only runs inside the `darthjee/tent` / `darthjee/tent-test` 1.4.0 images: never run `php` on the host.

## Hard constraints (apply to every step)

- No edit to any existing file under `proxy/extension/tests/` (specs, support classes, `bootstrap.php`), unless a brand-new shared double is genuinely needed — in that case add a new file and its `require_once` only.
- No change to constructor signatures, `build()`, constants kept on the middlewares, configuration keys, defaults, validation messages, headers, log text, log levels or operation order.
- Filter predicates are copied verbatim, in the same operand order.
- No helper prints; `@`-silenced calls (`@scandir`, `@filemtime`, `@fopen`) keep their `@`.
- Every new file is PSR-12 and carries a class docblock in the style of the existing `lib/cache/` classes.

## Steps

- [01 — Extract CacheFolderWalker](proxy/01-extract-cache-folder-walker.md)
- [02 — Extract GcRunBudget and PrivateEntryRemover](proxy/02-extract-gc-helpers.md)
- [03 — Extract InvalidationPath and InvalidationTargets](proxy/03-extract-invalidation-helpers.md)
- [04 — Update the proxy architecture doc](proxy/04-update-proxy-doc.md)
- [05 — Verify size, names and the full suite](proxy/05-verify.md)

## CI Checks

- `proxy/`: `docker-compose run --rm proxy_tests` (CI job: `proxy_extension_tests`)
- `proxy/`: `docker-compose run --rm proxy_lint` (Codacy reads the same `phpcs.xml`)

## Notes

- Keep the code refactor in its own commit(s), separate from the doc commit, per `docs/agents/contributing.md`.
- Automating the size check is out of scope (#80).
- Risk: a helper name colliding with a Tent class is a fatal error on every request; step 05 checks it against the 1.4.0 image.
- Risk: silently bypassing `createIterator()` would leave the `Vanishing*` safety specs passing for the wrong reason only if they still exercised the path — they assert the vanish happened (`vanished` counters), so a bypass makes them fail, which is the intended guard.
