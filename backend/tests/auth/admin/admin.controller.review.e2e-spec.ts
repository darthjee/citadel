import request from 'supertest';
import { UserStatus } from '../../../src/auth/entities/user.entity.js';
import { TokenService } from '../../../src/auth/session/token.service.js';
import { ErrorCodes } from '../../../src/core/errors/error-codes.js';
import { loginCookie, useTestApp } from '../../support/auth/apps/auth.controller.e2e-test-support.js';
import { expectErrorBody } from '../../support/auth/expectations/error-body.js';
import { tokenRowsOfUser } from '../../support/auth/fixtures/token-rows.js';
import {
  adminCookie,
  expectRevokedForDeny,
  loginTwiceAndLogoutOnce,
  seedUser,
} from '../../support/auth/requests/admin-review.js';
import { refresh } from '../../support/auth/requests/session-requests.js';

const GATE_401 = { status: 401, code: ErrorCodes.UNAUTHORIZED, message: 'Invalid or expired access token' };
const NOT_PENDING = { status: 422, code: ErrorCodes.USER_NOT_PENDING, message: 'Only pending users can be approved' };

describe('AdminController review (e2e)', () => {
  const ctx = useTestApp({ adminGuard: true, registerDefaultUser: false });

  let callerCookie: string;

  function userRow(username: string): { id?: number; status: UserStatus; isAdmin: boolean } {
    return ctx.userRepo.rows.find((row) => row.username === username)!;
  }

  function userId(username: string): number {
    return userRow(username).id as number;
  }

  function post(path: string, body: object = {}): request.Test {
    return request(ctx.app.getHttpServer()).post(path).set('Cookie', [callerCookie]).send(body);
  }

  beforeEach(async () => {
    callerCookie = await adminCookie(ctx);

    await seedUser(ctx, 'darth-pending', 'pending@example.com', UserStatus.PENDING);
    await seedUser(ctx, 'darth-denied', 'denied@example.com', UserStatus.DENIED);
  });

  describe('POST /admin/users/:id/approve.json', () => {
    function approve(username: string): request.Test {
      return post(`/admin/users/${userId(username)}/approve.json`);
    }

    describe('for a pending user', () => {
      let pendingCookie: string;
      let response: request.Response;

      beforeEach(async () => {
        pendingCookie = await loginCookie(ctx.app, 'darth-pending');
        await request(ctx.app.getHttpServer()).get('/protected').set('Cookie', [pendingCookie]).expect(401);

        response = await approve('darth-pending');
      });

      it('answers 200 with the approved user', () => {
        expect(response.status).toBe(200);
        expect(response.body).toEqual({
          user: {
            id: userId('darth-pending'),
            username: 'darth-pending',
            email: 'pending@example.com',
            isAdmin: false,
            createdAt: expect.any(String),
            status: UserStatus.APPROVED,
          },
        });
      });

      it('stores the approved status', () => {
        expect(userRow('darth-pending').status).toBe(UserStatus.APPROVED);
      });

      it('lets the existing access token through the gate', async () => {
        await request(ctx.app.getHttpServer()).get('/protected').set('Cookie', [pendingCookie]).expect(200);
      });
    });

    it.each([
      ['obi-wan', UserStatus.APPROVED],
      ['darth-denied', UserStatus.DENIED],
    ])('answers 422 USER_NOT_PENDING for %s (%s), leaving the status unchanged', async (username, status) => {
      const response = await approve(username);

      expectErrorBody(response, NOT_PENDING);
      expect(userRow(username).status).toBe(status);
    });

    it('answers 404 for an unknown user id', async () => {
      const response = await post('/admin/users/999999/approve.json');

      expectErrorBody(response, { status: 404, code: ErrorCodes.NOT_FOUND, message: 'User not found' });
    });

    it('never overwrites a deny landing between the lookup and the update', async () => {
      const update = ctx.userRepo.update;
      const spy = jest.spyOn(ctx.userRepo, 'update').mockImplementationOnce(async (criteria, partial) => {
        userRow('darth-pending').status = UserStatus.DENIED;

        return update(criteria, partial);
      });

      const response = await approve('darth-pending');

      expect(spy).toHaveBeenCalled();
      expectErrorBody(response, NOT_PENDING);
      expect(userRow('darth-pending').status).toBe(UserStatus.DENIED);
    });
  });

  describe('POST /admin/users/:id/deny.json', () => {
    function deny(username: string): request.Test {
      return post(`/admin/users/${userId(username)}/deny.json`);
    }

    function getProtected(cookie: string): request.Test {
      return request(ctx.app.getHttpServer()).get('/protected').set('Cookie', [cookie]);
    }

    beforeEach(async () => {
      await seedUser(ctx, 'leia', 'leia@example.com', UserStatus.APPROVED);
    });

    describe.each([
      ['darth-pending', UserStatus.PENDING],
      ['leia', UserStatus.APPROVED],
    ])('for %s (%s)', (username) => {
      let response: request.Response;

      beforeEach(async () => {
        await loginTwiceAndLogoutOnce(ctx, username);
        response = await deny(username);
      });

      it('answers 200 with the denied user', () => {
        expect(response.status).toBe(200);
        expect(response.body).toEqual({
          user: expect.objectContaining({ id: userId(username), username, status: UserStatus.DENIED }),
        });
        expect(userRow(username).status).toBe(UserStatus.DENIED);
      });

      it('revokes every active token with admin_denied, keeping already-revoked reasons', () => {
        expect(tokenRowsOfUser(ctx, username).every((row) => row.revokedAt)).toBe(true);
        expectRevokedForDeny(ctx, username);
      });
    });

    it('answers 200 for an already denied user, revoking a still-active token', async () => {
      userRow('darth-denied').status = UserStatus.APPROVED;
      await loginTwiceAndLogoutOnce(ctx, 'darth-denied');
      userRow('darth-denied').status = UserStatus.DENIED;

      const response = await deny('darth-denied').expect(200);

      expect(response.body.user.status).toBe(UserStatus.DENIED);
      expectRevokedForDeny(ctx, 'darth-denied');
    });

    it('answers 422 CANNOT_DENY_SELF for the caller, changing nothing', async () => {
      const response = await deny('obi-wan');

      expectErrorBody(response, { status: 422, code: ErrorCodes.CANNOT_DENY_SELF, message: 'You cannot deny your own account' });
      expect(userRow('obi-wan').status).toBe(UserStatus.APPROVED);
      expect(tokenRowsOfUser(ctx, 'obi-wan').every((row) => row.revokedAt === null)).toBe(true);
      await post('/admin/users/search.json').expect(201);
    });

    it('lets an admin deny another admin', async () => {
      userRow('leia').isAdmin = true;

      const response = await deny('leia').expect(200);

      expect(response.body.user).toEqual(expect.objectContaining({ isAdmin: true, status: UserStatus.DENIED }));
    });

    it('answers 404 for an unknown user id', async () => {
      const response = await post('/admin/users/999999/deny.json');

      expectErrorBody(response, { status: 404, code: ErrorCodes.NOT_FOUND, message: 'User not found' });
    });

    it("blocks the denied user's access token on the next request", async () => {
      const cookie = await loginCookie(ctx.app, 'leia');
      await getProtected(cookie).expect(200);

      await deny('leia').expect(200);

      expectErrorBody(await getProtected(cookie), GATE_401);
    });

    it('still blocks the access token when the bulk revoke fails after the status update', async () => {
      const cookie = await loginCookie(ctx.app, 'leia');
      jest.spyOn(ctx.app.get(TokenService), 'revokeUserTokens').mockRejectedValueOnce(new Error('revoke failed'));

      const response = await deny('leia');

      expect(response.status).toBe(500);
      expect(userRow('leia').status).toBe(UserStatus.DENIED);
      expect(tokenRowsOfUser(ctx, 'leia').every((row) => row.revokedAt === null)).toBe(true);
      expectErrorBody(await getProtected(cookie), GATE_401);
    });

    it('answers a later refresh with a revoked token with a plain 401, without replay detection', async () => {
      const refreshToken = await loginTwiceAndLogoutOnce(ctx, 'leia');
      await deny('leia').expect(200);

      await refresh(ctx, refreshToken).expect(401);

      expectRevokedForDeny(ctx, 'leia');
    });
  });
});
