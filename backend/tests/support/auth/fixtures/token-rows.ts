import { RefreshToken } from '../../../../src/auth/entities/refresh-token.entity.js';
import { hashToken } from '../../../../src/core/shared/token-hash.js';
import type { TestAppContext } from '../apps/auth.controller.e2e-test-support.js';

/**
 * @param {TestAppContext} ctx - The e2e context, read at call time.
 * @param {string} refreshToken - The plaintext refresh token.
 * @returns {RefreshToken} The stored row of that token.
 * @throws {Error} When no row matches.
 */
export function tokenRowOf(ctx: TestAppContext, refreshToken: string): RefreshToken {
  const row = ctx.refreshTokenRepo.rows.find((candidate) => candidate.tokenHash === hashToken(refreshToken));

  if (!row) {
    throw new Error('refresh token row not found');
  }

  return row;
}

/**
 * @param {TestAppContext} ctx - The e2e context, read at call time.
 * @param {string} sessionUuid - The session to look into.
 * @returns {RefreshToken[]} The unrevoked rows of that session.
 */
export function activeTokenRowsOf(ctx: TestAppContext, sessionUuid: string): RefreshToken[] {
  return ctx.refreshTokenRepo.rows.filter((row) => row.sessionUuid === sessionUuid && !row.revokedAt);
}

/**
 * @param {TestAppContext} ctx - The e2e context, read at call time.
 * @param {string} username - An existing user.
 * @returns {RefreshToken[]} Every refresh-token row of that user.
 */
export function tokenRowsOfUser(ctx: TestAppContext, username: string): RefreshToken[] {
  const { id } = ctx.userRepo.rows.find((row) => row.username === username)!;

  return ctx.refreshTokenRepo.rows.filter((row) => row.userId === id);
}
