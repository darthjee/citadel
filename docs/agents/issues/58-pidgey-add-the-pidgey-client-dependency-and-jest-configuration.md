# Issue: Pidgey: add the pidgey-client dependency and Jest configuration

## Description
Add the `pidgey-client` dependency to the backend and make Jest able to load it.

Context: the backend sends email through the `EmailMethod` seam in `backend/src/mail/`, with `native` (SMTP through nodemailer) as the only method. Pidgey is being added as a second method, in a new `backend/src/pidgey/` module built on the official `pidgey-client` package. This issue only prepares the dependency and test tooling.

Part of #53.

## Spec
[tooling.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/tooling.md) (sections "Dependency", "Jest", "Node.js floor")

## Expected Behavior
- `pidgey-client` is pinned to exactly `0.1.0` in `backend/package.json`, with the lockfile updated. It is installed through `docker-compose`, never on the host.
- `backend/jest.config.mjs` can load the ESM-only package: a `.js` transform (the same `@swc/jest` setup, CommonJS output) that covers `pidgey-client`, and a `transformIgnorePatterns` exception so `node_modules/pidgey-client` is transformed. The integration Jest config inherits it.
- Only files under `backend/src/pidgey/` may import `pidgey-client`.
- No Node.js image change is needed: the local and CircleCI images meet the 22.12 floor.

## Solution
Verified on `darthjee/node:0.2.1` (Node.js 22.21.1) in a throwaway copy of the backend.

Add to `backend/jest.config.mjs`, keeping the existing `.ts` transform:

```js
transform: {
  // existing '^.+\\.ts$' entry
  '^.+\\.js$': ['@swc/jest', { jsc: { target: 'es2022' }, module: { type: 'commonjs' } }],
},
transformIgnorePatterns: ['/node_modules/(?!pidgey-client/)'],
```

- The existing `moduleNameMapper` needs no change: the package's own `./x.js` imports resolve with it.
- `jest.integration.config.mjs` needs no change: it spreads the base config.
- `collectCoverageFrom` needs no change.

Alternatives rejected:
- **Jest's native ESM mode** (`--experimental-vm-modules`): experimental, and it changes how the whole suite runs for one package.
- **A manual mock through `moduleNameMapper`**: the real package would never load under Jest, so later specs could not rely on its real classes, such as `PidgeyError`.

## Dependency check
`pidgey-client@0.1.0` has no runtime dependencies and no install scripts, is MIT licensed and points to `darthjee/pidgey`. The exact pin plus the `yarn.lock` integrity hash is enough; no further measure is needed.

## Required tests
- A smoke spec, `backend/src/pidgey/tests/pidgey-client.spec.ts`, imports the real package, checks `VERSION` is `0.1.0`, builds a `PidgeyClient` and checks an `http://` base URL throws `PidgeyError`. It makes no network call. It is needed because nothing else imports `pidgey-client` yet: `app.module.spec.ts` passes with the dependency installed even without the Jest change.
- The full unit suite, including `core/tests/app.module.spec.ts`, passes with the dependency installed.
- The integration suite still starts with the inherited Jest transform.

## Out of Scope
- The `pidgey/` module and any change to `mail/`. The smoke spec is the only file this issue adds under `pidgey/`.
- A lint rule restricting `pidgey-client` imports: like `nodemailer`, the restriction stays a convention checked in review.
- An integration smoke spec: the integration config inherits the same transform, and its specs need MySQL.

## Blocked by
None.

## Owner
`backend`

A change to a spec decision updates the spec (`docs/agents/specs/pidgey/`) in the same PR. For this issue, add the smoke spec to the "Required tests" of `tooling.md`.
