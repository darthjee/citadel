import { loginAs, loginCookie, registerUser } from './auth-requests.js';
import { logout } from './session-requests.js';
import { RevokedReason } from '../../../../src/auth/entities/refresh-token.entity.js';
import { UserStatus } from '../../../../src/auth/entities/user.entity.js';
import type { TestAppContext } from '../apps/auth.controller.e2e-test-support.js';
import { tokenRowsOfUser } from '../fixtures/token-rows.js';

const ADMIN_USERNAME = 'obi-wan';

/**
 * Registers `obi-wan`, promotes it to admin and logs it in.
 *
 * @param {TestAppContext} ctx - The e2e context, read at call time.
 * @returns {Promise<string>} The admin's `access_token` cookie.
 */
export async function adminCookie(ctx: TestAppContext): Promise<string> {
  await registerUser(ctx.app, { username: ADMIN_USERNAME, email: 'obi-wan@example.com' });
  ctx.userRepo.rows.find((row) => row.username === ADMIN_USERNAME)!.isAdmin = true;

  return loginCookie(ctx.app, ADMIN_USERNAME);
}

/**
 * Registers `darthjee` (the target user) first, then registers, promotes and logs in the admin
 * via `adminCookie`. The order matters: the search assertions expect `darthjee` before `obi-wan`.
 *
 * @param {TestAppContext} ctx - The e2e context, read at call time.
 * @returns {Promise<{ adminCookie: string; targetUserId: number }>} The admin's `access_token`
 * cookie and the id of the `darthjee` user.
 */
export async function adminWithTarget(
  ctx: TestAppContext,
): Promise<{ adminCookie: string; targetUserId: number }> {
  await registerUser(ctx.app, { username: 'darthjee', email: 'darthjee@example.com' });
  const targetUserId = ctx.userRepo.rows.find((row) => row.username === 'darthjee')!.id as number;

  return { adminCookie: await adminCookie(ctx), targetUserId };
}

/**
 * Seeds a user straight into the in-memory repo (no session), reusing the admin's password
 * digest (`my-password`) so the user can still log in, without one bcrypt hash per user.
 * Requires `adminCookie` to have registered the admin.
 *
 * @param {TestAppContext} ctx - The e2e context, read at call time.
 * @param {string} username - The new user's name.
 * @param {string} email - The new user's email.
 * @param {UserStatus} status - The new user's approval status.
 * @returns {Promise<void>} Resolves once the row is saved.
 */
export async function seedUser(
  ctx: TestAppContext,
  username: string,
  email: string,
  status: UserStatus,
): Promise<void> {
  const { passwordDigest } = ctx.userRepo.rows.find((row) => row.username === ADMIN_USERNAME)!;

  await ctx.userRepo.save(ctx.userRepo.create({ username, email, passwordDigest, isAdmin: false, status }));
}

/**
 * Logs `username` in twice (two sessions), then logs the second session out, so the user has
 * one active refresh token and one already revoked with `logout`.
 *
 * @param {TestAppContext} ctx - The e2e context, read at call time.
 * @param {string} username - A user whose password is `my-password`.
 * @returns {Promise<string>} The refresh token of the still-active session.
 */
export async function loginTwiceAndLogoutOnce(ctx: TestAppContext, username: string): Promise<string> {
  const first = await loginAs(ctx.app, username).expect(201);
  const second = await loginAs(ctx.app, username).expect(201);

  await logout(ctx, second.body.refreshToken);

  return first.body.refreshToken;
}

/**
 * Asserts the token rows left by `loginTwiceAndLogoutOnce` followed by a deny: the first login
 * was active (so `admin_denied`); the logged-out session keeps its `logout` reason.
 *
 * @param {TestAppContext} ctx - The e2e context, read at call time.
 * @param {string} username - The denied user.
 * @returns {void}
 */
export function expectRevokedForDeny(ctx: TestAppContext, username: string): void {
  expect(tokenRowsOfUser(ctx, username).map((row) => row.revokedReason).sort()).toEqual(
    [RevokedReason.ADMIN_DENIED, RevokedReason.LOGOUT],
  );
}
