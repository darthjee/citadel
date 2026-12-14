import request from 'supertest';
import { UserStatus } from '../../../src/auth/entities/user.entity.js';
import { useTestApp } from '../../support/auth/apps/auth.controller.e2e-test-support.js';
import { expectValidationErrorBody } from '../../support/auth/expectations/error-body.js';
import { adminWithTarget, seedUser } from '../../support/auth/requests/admin-review.js';

describe('AdminController (e2e)', () => {
  const ctx = useTestApp({ adminGuard: true, registerDefaultUser: false });

  describe('when the caller is an admin', () => {
    let adminCookie: string;
    let targetUserId: number;

    beforeEach(async () => {
      ({ adminCookie, targetUserId } = await adminWithTarget(ctx));
    });

    describe('POST /admin/users/search.json', () => {
      describe('when q is omitted', () => {
        let response: request.Response;

        beforeEach(async () => {
          response = await request(ctx.app.getHttpServer())
            .post('/admin/users/search.json')
            .set('Cookie', [adminCookie])
            .send({})
            .expect(201);
        });

        it('returns every user', () => {
          expect(response.body.users).toEqual(
            expect.arrayContaining([
              expect.objectContaining({
                id: targetUserId,
                username: 'darthjee',
                email: 'darthjee@example.com',
                isAdmin: false,
                createdAt: expect.any(String),
                status: 'approved',
              }),
            ]),
          );
        });

        it('sets the X-Skip-Cache header', () => {
          expect(response.headers['x-skip-cache']).toBe('true');
        });
      });

      it('filters by q against username/email', async () => {
        const response = await request(ctx.app.getHttpServer())
          .post('/admin/users/search.json')
          .set('Cookie', [adminCookie])
          .send({ q: 'darth' })
          .expect(201);

        expect(response.body.users).toHaveLength(1);
        expect(response.body.users[0]).toEqual(expect.objectContaining({ username: 'darthjee' }));
      });

      describe('by status', () => {
        function search(body: object): request.Test {
          return request(ctx.app.getHttpServer())
            .post('/admin/users/search.json')
            .set('Cookie', [adminCookie])
            .send(body);
        }

        function usernames(response: request.Response): string[] {
          return response.body.users.map((user: { username: string }) => user.username).sort();
        }

        function userId(username: string): number {
          return ctx.userRepo.rows.find((row) => row.username === username)!.id as number;
        }

        beforeEach(async () => {
          await seedUser(ctx, 'darth-pending', 'pending@example.com', UserStatus.PENDING);
          await seedUser(ctx, 'darth-denied', 'denied@example.com', UserStatus.DENIED);
          await seedUser(ctx, 'luke-pending', 'luke@example.com', UserStatus.PENDING);
        });

        it.each([
          [UserStatus.PENDING, ['darth-pending', 'luke-pending']],
          [UserStatus.APPROVED, ['darthjee', 'obi-wan']],
          [UserStatus.DENIED, ['darth-denied']],
        ])('filters by status %s', async (status, expected) => {
          const response = await search({ status }).expect(201);

          expect(usernames(response)).toEqual(expected);
        });

        it('ANDs q with status', async () => {
          const response = await search({ q: 'darth', status: UserStatus.PENDING }).expect(201);

          expect(usernames(response)).toEqual(['darth-pending']);
        });

        it('returns users of every status when status is omitted', async () => {
          const response = await search({}).expect(201);

          expect(usernames(response)).toEqual([
            'darth-denied',
            'darth-pending',
            'darthjee',
            'luke-pending',
            'obi-wan',
          ]);
        });

        it('rejects an unknown status with 400 VALIDATION_FAILED', async () => {
          const response = await search({ status: 'bogus' });

          expectValidationErrorBody(response);
        });

        describe('the response', () => {
          let response: request.Response;

          beforeEach(async () => {
            response = await search({}).expect(201);
          });

          it('carries the calling admin id as currentUserId', () => {
            expect(response.body.currentUserId).toBe(userId('obi-wan'));
          });

          it('carries the status of every item', () => {
            expect(response.body.users).toEqual(
              expect.arrayContaining([
                {
                  id: userId('darth-pending'),
                  username: 'darth-pending',
                  email: 'pending@example.com',
                  isAdmin: false,
                  createdAt: expect.any(String),
                  status: UserStatus.PENDING,
                },
                expect.objectContaining({ username: 'darth-denied', status: UserStatus.DENIED }),
                expect.objectContaining({ username: 'obi-wan', status: UserStatus.APPROVED }),
              ]),
            );
          });
        });
      });
    });
  });
});
