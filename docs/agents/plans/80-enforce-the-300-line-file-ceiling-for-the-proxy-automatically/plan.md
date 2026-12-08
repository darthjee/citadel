# Plan: Enforce the 300-line file ceiling for the proxy automatically

Issue: [80-enforce-the-300-line-file-ceiling-for-the-proxy-automatically.md](../../issues/80-enforce-the-300-line-file-ceiling-for-the-proxy-automatically.md)

## Overview

Add `SlevomatCodingStandard.Files.FileLength` (300 lines, counting comments and blank lines) to the root `phpcs.xml`, so the local `proxy_lint` service and Codacy fail on oversized proxy PHP files. Add a `proxy_lint` CircleCI job that runs the same ruleset, and wire it into the workflow like the other test/lint jobs. Update the docs to describe the ceiling as enforced, and drop the 400-line exception for integration tests.

## Agents involved

- [proxy](proxy.md)
- [infra](infra.md)

## Shared contracts

- Ruleset: the root `phpcs.xml` stays the single ruleset. Its `<file>` entries are relative paths (`proxy/extension/lib`, ...), resolved against the ruleset file's own directory, so any runner must mount or check out the repo root with `phpcs.xml` and `proxy/` side by side.
- Lint command: `vendor/bin/phpcs --standard=<repo root>/phpcs.xml`, run from the `darthjee/tent-test:1.4.0` image's working directory (where `vendor/` lives; it already ships `slevomat/coding-standard`). Exit code is non-zero on any PSR-12 or file-length error.
- CI job name: `proxy_lint`.
