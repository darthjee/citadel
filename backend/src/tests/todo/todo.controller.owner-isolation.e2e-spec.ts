import { ALICE, ALICE_ORG, base, send } from './support/build-todo-test-app.js';
import { ORG_MEMBERS } from './support/owner-matrix.js';
import { useTodoTestApp } from './support/use-todo-test-app.js';

describe('TodoController (e2e)', () => {
  const ctx = useTodoTestApp();

  describe('owner isolation', () => {
    it('never counts or shows another owner\'s items', async () => {
      const index = await send(ctx.app, 'get', `${base(null)}/lists.json`, ALICE).expect(200);
      const ids = (index.body as Array<{ id: number }>).map((row) => row.id);

      expect(ids).toContain(ctx.fixtures.alicePersonal);
      expect(ids).not.toContain(ctx.fixtures.bobPersonal);
      expect(ids).not.toContain(ctx.fixtures.aliceOrg);
      expect((index.body as Array<{ id: number; items_count: number }>).find((row) => row.id === ctx.fixtures.alicePersonal)
        ?.items_count).toBe(1);

      const show = await send(ctx.app, 'get', `${base(null)}/lists/${ctx.fixtures.alicePersonal}.json`, ALICE).expect(200);
      expect((show.body.items as Array<{ id: number }>).map((row) => row.id)).toEqual([ctx.fixtures.items.alicePersonal]);
    });

    it('lists only the organization\'s lists in its context', async () => {
      const index = await send(ctx.app, 'get', `${base(ALICE_ORG)}/lists.json`, ORG_MEMBERS.user).expect(200);
      const ids = (index.body as Array<{ id: number }>).map((row) => row.id);

      expect(ids).toContain(ctx.fixtures.aliceOrg);
      expect(ids).not.toContain(ctx.fixtures.alicePersonal);
      expect(ids).not.toContain(ctx.fixtures.bobOrg);
    });
  });
});
