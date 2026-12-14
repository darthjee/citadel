import { RefreshToken, RevokedReason } from '../../../../src/auth/entities/refresh-token.entity.js';
import { User, UserStatus } from '../../../../src/auth/entities/user.entity.js';

// Far longer than any test run, since the expiry below is computed once, at import time.
const ACTIVE_WINDOW_MS = 60 * 60 * 1000;

/**
 * @param {Partial<User>} over - Columns replacing the defaults.
 * @returns {User} A new approved, non-admin `darthjee` row with id 1.
 */
export function userRow(over: Partial<User> = {}): User {
  return {
    id: 1,
    username: 'darthjee',
    email: 'darthjee@example.com',
    isAdmin: false,
    status: UserStatus.APPROVED,
    ...over,
  } as User;
}

/**
 * @param {Partial<User>} over - Columns replacing the defaults.
 * @returns {User} A `userRow` awaiting approval.
 */
export function pendingUserRow(over: Partial<User> = {}): User {
  return userRow({ status: UserStatus.PENDING, ...over });
}

/**
 * @param {Partial<User>} over - Columns replacing the defaults.
 * @returns {User} A denied `userRow`.
 */
export function deniedUserRow(over: Partial<User> = {}): User {
  return userRow({ status: UserStatus.DENIED, ...over });
}

/** An unrevoked, unexpired refresh-token row of user 1. Frozen: spread it to get a mutable copy. */
export const ACTIVE_REFRESH_TOKEN: RefreshToken = Object.freeze({
  id: 10,
  userId: 1,
  revokedAt: null,
  expiresAt: new Date(Date.now() + ACTIVE_WINDOW_MS),
} as RefreshToken);

/**
 * @returns {RefreshToken} An unrevoked refresh-token row that expired a second ago.
 */
export function expiredRefreshToken(): RefreshToken {
  return { ...ACTIVE_REFRESH_TOKEN, expiresAt: new Date(Date.now() - 1000) } as RefreshToken;
}

/**
 * @param {RevokedReason} reason - Why the token was revoked.
 * @returns {RefreshToken} An unexpired refresh-token row revoked just now.
 */
export function revokedRefreshToken(reason: RevokedReason = RevokedReason.ROTATED): RefreshToken {
  return { ...ACTIVE_REFRESH_TOKEN, revokedAt: new Date(), revokedReason: reason } as RefreshToken;
}

/**
 * @param {Record<string, unknown>} over - Fields replacing the defaults.
 * @returns {{ username: string, email: string, password: string }} A valid registration payload.
 */
export function registrationBody(
  over: Record<string, unknown> = {},
): { username: string; email: string; password: string } {
  return { username: 'darthjee', email: 'darthjee@example.com', password: 'my-password', ...over };
}
