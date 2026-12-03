# Backend Plan: Pidgey: add the pidgey-client dependency and Jest configuration

Main plan: [plan.md](plan.md)

## Overview
Pin `pidgey-client@0.1.0`, add a `.js` transform to the Jest config so the ESM-only package loads, and add a smoke spec that imports it.

## Context
Part of epic #53. Spec: `docs/agents/specs/pidgey/tooling.md`. Nothing imports `pidgey-client` until later issues, so without the smoke spec the existing suite passes even if the Jest change is missing or broken. The configuration and spec below were verified on `darthjee/node:0.2.1` in a throwaway copy of the backend.

## Implementation Steps

### Step 1 — Add the dependency
Through `docker-compose`, never on the host, run `yarn add pidgey-client@0.1.0 --exact` in the backend. `package.json` must read `"pidgey-client": "0.1.0"` under `dependencies`, and `yarn.lock` must be updated.

### Step 2 — Load the package under Jest and prove it
Write the smoke spec first and see it fail with `Jest encountered an unexpected token`:

```ts
import { PidgeyClient, PidgeyError, VERSION } from 'pidgey-client';

describe('pidgey-client under Jest', () => {
  it('loads the ESM-only package', () => {
    expect(VERSION).toBe('0.1.0');
    expect(new PidgeyClient({ token: 'test-token', baseUrl: 'https://pidgey.example.com' })).toBeInstanceOf(PidgeyClient);
    expect(() => new PidgeyClient({ token: 'test-token', baseUrl: 'http://pidgey.example.com' })).toThrow(PidgeyError);
  });
});
```

Then, in `backend/jest.config.mjs`, keep the existing `.ts` transform and add:

```js
transform: {
  // existing '^.+\\.ts$' entry
  '^.+\\.js$': ['@swc/jest', { jsc: { target: 'es2022' }, module: { type: 'commonjs' } }],
},
transformIgnorePatterns: ['/node_modules/(?!pidgey-client/)'],
```

Add a short comment saying why, and update the file's header comment where it says only `.ts` files are compiled. `moduleNameMapper`, `collectCoverageFrom` and `jest.integration.config.mjs` need no change.

In `docs/agents/specs/pidgey/tooling.md`, add the smoke spec to "Required tests".

## Files to Change
- `backend/package.json` — add `pidgey-client` pinned to `0.1.0`.
- `backend/yarn.lock` — updated by `yarn add`.
- `backend/jest.config.mjs` — `.js` transform and `transformIgnorePatterns` exception.
- `backend/src/pidgey/tests/pidgey-client.spec.ts` — new smoke spec; the only file added under `pidgey/`.
- `docs/agents/specs/pidgey/tooling.md` — list the smoke spec under "Required tests".

## CI Checks
Run in the backend through `docker-compose` (service `citadel_placeholder_tests`):
- `backend`: `yarn coverage` (CI job: `backend_tests`)
- `backend`: `yarn test:integration` (CI job: `backend_integration`)
- `backend`: `yarn lint` (CI job: `backend_checks`)

## Notes
- Do not add a lint rule restricting `pidgey-client` imports, an integration smoke spec, a `pidgey/` module or any change to `mail/`.
- No Node.js image change is needed.
- The local `darthjee/citadel_placeholder` image may need building first (`docker-compose build base_build`).
