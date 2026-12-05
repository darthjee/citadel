import { ALICE_ORG, base, BOB, BOB_ORG, send, withoutTimestamp } from './support/build-todo-test-app.js';
import { ORG_MEMBERS, UNIFORM_403 } from './support/owner-matrix.js';
import { useTodoTestApp } from './support/use-todo-test-app.js';

describe('TodoController (e2e)', () => {
  const ctx = useTodoTestApp();

  describe('roles (security review)', () => {
    it('answers the uniform 403 to a user member on list rename', async () => {
      const response = await send(ctx.app, 'patch', `${base(ALICE_ORG)}/lists/${ctx.fixtures.aliceOrg}.json`, ORG_MEMBERS.user, {
        name: 'Renamed',
      }).expect(403);

      expect(withoutTimestamp(response)).toEqual(UNIFORM_403);
    });

    it('answers the uniform 403 to a user member on item delete', async () => {
      const path = `${base(ALICE_ORG)}/lists/${ctx.fixtures.aliceOrg}/items/${ctx.fixtures.items.aliceOrg}.json`;
      const response = await send(ctx.app, 'delete', path, ORG_MEMBERS.user).expect(403);

      expect(withoutTimestamp(response)).toEqual(UNIFORM_403);
    });

    it('lets Bob manage his own organization\'s lists', async () => {
      await send(ctx.app, 'get', `${base(BOB_ORG)}/lists/${ctx.fixtures.bobOrg}.json`, BOB).expect(200);
    });
  });
});
