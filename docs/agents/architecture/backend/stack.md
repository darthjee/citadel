# Architecture — Backend — Stack

Part of [Architecture — Backend](../backend.md).

## Stack

- NestJS (Express platform adapter) + TypeScript, strict mode, ES Modules
  (`"module": "NodeNext"`, `.js` extensions required on every relative import path, per
  Node's ESM resolution rules)
- TypeORM (entity/repository ORM + CLI migrations) + MySQL 9.3 (the `mysql:9.3.0` image used in
  dev, tests and CI), connection pool capped at
  `poolSize: 5` (a small pool keeps the database connection count low)
- Jest + `@swc/jest` (transform) + `supertest` (e2e HTTP assertions) + `@nestjs/testing`
- ESLint (flat config, `typescript-eslint` + the same `complexity`/`jsdoc`/`import`/
  `sort-class-members` plugins used project-wide)
- Yarn (package manager)
