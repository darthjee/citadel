# Plan: Move core source files and specs into areas: cache, origin

Issue: [185-move-core-source-files-and-specs-into-areas-cache-origin.md](../../issues/185-move-core-source-files-and-specs-into-areas-cache-origin.md)

## Overview
Move the 5 cache and 2 origin source files of `backend/src/core/` into `cache/` and `origin/`, with their 7 specs, and move `route-discovery.ts` to `backend/tests/support/core/discovery/`. Then update every import, doc and comment that names an old path. It is a pure move: the only other code change is one more `'..'` in `SRC_ROOT`.

## Agents involved

- [backend](backend.md)
- [proxy](proxy.md)

## Shared contracts

- `backend/src/core/cache-class.ts` becomes `backend/src/core/cache/cache-class.ts`. `backend` moves the file; `proxy` cites the new path in two comments. There is no runtime dependency, so the two can work in parallel.
