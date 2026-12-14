import request from 'supertest';
import type { TestAppContext } from '../apps/auth.controller.e2e-test-support.js';

/**
 * @param {TestAppContext} ctx - The e2e context, read at call time.
 * @param {string} refreshToken - The token to rotate.
 * @returns {request.Test} The un-awaited `POST /auth/refresh.json`, asserting no status.
 */
export function refresh(ctx: TestAppContext, refreshToken: string): request.Test {
  return request(ctx.app.getHttpServer()).post('/auth/refresh.json').send({ refreshToken });
}

/**
 * Logs the session of `refreshToken` out through `DELETE /auth/logoff.json`, expecting `204`.
 *
 * @param {TestAppContext} ctx - The e2e context, read at call time.
 * @param {string} refreshToken - A token of the session to end.
 * @returns {Promise<void>} Resolves once the response was checked.
 */
export async function logout(ctx: TestAppContext, refreshToken: string): Promise<void> {
  await request(ctx.app.getHttpServer()).delete('/auth/logoff.json').send({ refreshToken }).expect(204);
}

/**
 * @param {TestAppContext} ctx - The e2e context, read at call time.
 * @param {string} refreshToken - The token to check.
 * @returns {request.Test} The un-awaited `POST /auth/status.json`, expecting `201`.
 */
export function status(ctx: TestAppContext, refreshToken: string): request.Test {
  return request(ctx.app.getHttpServer()).post('/auth/status.json').send({ refreshToken }).expect(201);
}
