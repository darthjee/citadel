import type { INestApplication } from '@nestjs/common';
import { buildTodoTestApp, TODO_SETUP_TIMEOUT_MS, type TodoTestApp } from './build-todo-test-app.js';
import { createOwnerFixtures, type OwnerFixtures, seedOrgRoles } from './owner-matrix.js';

/** What a todo e2e spec file gets back from {@link useTodoTestApp}: lazy getters, valid once `beforeAll` ran. */
export interface TodoTestContext {
  readonly app: INestApplication;
  readonly harness: TodoTestApp;
  readonly fixtures: OwnerFixtures;
}

/**
 * Registers the todo e2e lifecycle: one app per spec file, built in `beforeAll` (with the org roles
 * seeded and the owner fixtures created) and closed in `afterAll`. Nothing runs at import time.
 * Must be called synchronously inside a `describe` body.
 * @returns {TodoTestContext} Getters for the app, the harness and the owner fixtures.
 */
export function useTodoTestApp(): TodoTestContext {
  let harness: TodoTestApp;
  let fixtures: OwnerFixtures;

  beforeAll(async () => {
    harness = await buildTodoTestApp();
    seedOrgRoles(harness.seedMembership);
    fixtures = await createOwnerFixtures(harness.app);
  }, TODO_SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await harness.app.close();
  });

  return {
    get app() {
      return harness.app;
    },
    get harness() {
      return harness;
    },
    get fixtures() {
      return fixtures;
    },
  };
}
