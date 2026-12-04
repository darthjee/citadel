# Tooling

## Dependency

- `pidgey-client` is pinned to exactly `0.1.0` in `backend/package.json`, installed through docker-compose (never on the host).
- It is imported only by files under `backend/src/pidgey/`, mirroring `nodemailer` being imported only by `mail.module.ts`.

## Jest

`backend/jest.config.mjs` compiles to CommonJS and transforms only `.ts` files, but `pidgey-client` is an ESM-only package, so it fails to load under Jest. `core/tests/app.module.spec.ts` imports `AppModule` and would load it. The fix:

- add a `.js` transform (the same `@swc/jest` setup, CommonJS output) that covers `pidgey-client`;
- add a `transformIgnorePatterns` exception so `node_modules/pidgey-client` is transformed;
- the integration Jest config inherits it.

## Node.js floor

`pidgey-client` needs Node.js 22.12 or later.

| Environment | Image | Node.js | Meets the floor |
|---|---|---|---|
| Local | `darthjee/node:0.2.1` | 22.21.1 | yes |
| CircleCI | `darthjee/circleci_node:0.2.1` | 22.14.0 (checked with `docker run --rm darthjee/circleci_node:0.2.1 node --version`) | yes |
| CircleCI | `darthjee/circleci_citadel_placeholder-base:0.0.1` | built from the CircleCI node image | yes (inherited, not run separately) |

No `infra` issue is needed for the Node.js version.

## Reference

- Client guide: https://github.com/darthjee/citadel/blob/main/docs/agents/external/pidgey-nodejs/README.md
- Limits and compatibility: https://github.com/darthjee/citadel/blob/main/docs/agents/external/pidgey-nodejs/limits-and-compatibility.md
- Jest config: https://github.com/darthjee/citadel/blob/main/backend/jest.config.mjs
- CircleCI config: https://github.com/darthjee/citadel/blob/main/.circleci/config.yml

## Required tests

- A smoke spec, `backend/src/pidgey/tests/pidgey-client.spec.ts`, imports `pidgey-client` and passes: it loads the package under Jest, builds a client with an `https` base URL and rejects an `http` one with `PidgeyError`.
- The full unit suite, including `core/tests/app.module.spec.ts`, passes with the dependency installed.
- The integration suite still starts with the inherited Jest transform.
