# Proxy Plan: Reduce size of proxy tests

Main plan: [plan.md](plan.md)

## Overview
Split six test files by behaviour and share their scaffolding through traits, helpers, abstract test
cases, provider classes and named doubles. All paths below are relative to `proxy/extension/tests/`
unless they start at the repository root.

## Context
The issue holds the target tree, namespaces, helper table, design decisions and pinned edge cases.
It is the reference for every step. `proxy/extension/lib/` and both rule configurations stay
unchanged.

## Steps

- [01 — Baseline and shared helpers](proxy/01-shared-helpers.md)
- [02 — Test cases, doubles and providers](proxy/02-test-cases-doubles-providers.md)
- [03 — Split the middleware tests](proxy/03-split-middlewares.md)
- [04 — Split the cookie and wiring tests](proxy/04-split-cookie-and-wiring.md)
- [05 — Split the integration tests](proxy/05-split-integration.md)
- [06 — Remove originals, document and verify](proxy/06-remove-document-verify.md)

## CI Checks
- `proxy/extension`: `docker-compose run --rm proxy_tests` (CI job: `proxy_extension_tests`)
- `proxy/extension/tests`: `docker-compose run --rm proxy_lint` (local only, no CI job)

## Notes
- Never run `php` on the host; use `docker-compose`.
- Add each `require_once` to `bootstrap.php` in the same commit as its file: traits before their
  users, parents before children.
- Between steps 03 and 05 originals and successors coexist, so the test count is temporarily higher.
- `docs/agents/architecture/proxy.md` is outside `proxy/`; this plan assigns it to the proxy agent
  because the issue needs no other specialist.
