// Jest itself always runs as CommonJS regardless of this package's
// "type": "module" — `@swc/jest` compiles each test/source `.ts` file (and
// the `.js` files of the ESM-only dependencies listed below) to CommonJS for
// Jest's runtime (NestJS's own recommended Jest/SWC setup;
// unlike `ts-jest`, it isn't affected by `tsconfig.json`'s NodeNext module
// setting or by `package.json`'s "type": "module"), and `moduleNameMapper`
// strips the explicit `.js` extensions our NodeNext-style source imports
// use (e.g. `./auth.service.js`) so Jest resolves them back to the `.ts`
// source files.
/** @type {import('jest').Config} */
const config = {
  rootDir: '.',
  // `src` stays in `roots` so files that no test imports are still reported by
  // coverage.
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  testEnvironment: 'node',
  moduleFileExtensions: ['js', 'json', 'ts'],
  testRegex: '.*\\.(spec|e2e-spec)\\.ts$',
  transform: {
    '^.+\\.ts$': [
      '@swc/jest',
      {
        jsc: {
          parser: { syntax: 'typescript', decorators: true },
          transform: { legacyDecorator: true, decoratorMetadata: true },
          target: 'es2022',
        },
        module: { type: 'commonjs' },
      },
    ],
    '^.+\\.js$': ['@swc/jest', { jsc: { target: 'es2022' }, module: { type: 'commonjs' } }],
  },
  // `pidgey-client` is ESM-only, so unlike the rest of `node_modules` it has to
  // be transformed (by the `.js` entry above) before Jest can load it.
  transformIgnorePatterns: ['/node_modules/(?!pidgey-client/)'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  collectCoverageFrom: [
    'src/**/*.(t|j)s',
    '!src/**/*.spec.ts',
    '!src/**/*.e2e-spec.ts',
    // MySQL-backed specs run only under `yarn test:integration` (no coverage).
    '!src/**/*.integration-spec.ts',
    // Bootstrap/wiring and TypeORM migrations are exercised by booting the
    // app, by `yarn migration:run`/`migration:revert` against a real
    // database and by the MySQL-backed `yarn test:integration` suite (see
    // docs/agents/architecture/backend.md), not by unit
    // tests — excluded here the same way `nest new`'s default Jest config
    // excludes `main.ts`.
    '!src/main.ts',
    '!src/app.module.ts',
    '!src/mail/mail.module.ts',
    '!src/database/**',
    // All test code (specs, `*.test-support.ts` / `*.e2e-test-support.ts`
    // helpers, `support/` modules and fixtures) lives under `tests/`, outside the
    // `src/`-scoped globs above, so it stays out of the coverage denominator.
  ],
  coverageDirectory: 'coverage',
  // The first four are Jest's defaults, which setting this key replaces. `lcov`
  // must stay because CI uploads `coverage/lcov.info` to Codacy.
  // `json-summary` produces `coverage/coverage-summary.json` for before/after
  // comparisons.
  coverageReporters: ['clover', 'json', 'lcov', 'text', 'json-summary'],
};

export default config;
