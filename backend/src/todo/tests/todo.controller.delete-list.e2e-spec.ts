import { ALICE, ALICE_ORG, base, createItem, createList, send, withoutTimestamp } from './support/build-todo-test-app.js';
import { type OwnerFixtures, UNIFORM_404 } from './support/owner-matrix.js';
import { useTodoTestApp } from './support/use-todo-test-app.js';

describe('TodoController (e2e)', () => {
  const ctx = useTodoTestApp();

  describe('deleting a list', () => {
    it('answers 409 LIST_HAS_ITEMS while it has items, and 204 once emptied', async () => {
      const list = await createList(ctx.app, ALICE, null);
      const item = await createItem(ctx.app, ALICE, null, list.id);

      const conflict = await send(ctx.app, 'delete', `${base(null)}/lists/${list.id}.json`, ALICE).expect(409);
      expect(withoutTimestamp(conflict)).toEqual({
        error: { code: 'LIST_HAS_ITEMS', message: 'List has items' },
        statusCode: 409,
      });
      expect(conflict.headers['x-cache-invalidate']).toBeUndefined();

      await send(ctx.app, 'delete', `${base(null)}/lists/${list.id}/items/${item.id}.json`, ALICE).expect(204);
      await send(ctx.app, 'delete', `${base(null)}/lists/${list.id}.json`, ALICE).expect(204);
    });

    it.each([
      ['another user\'s', null, (f: OwnerFixtures) => f.bobPersonal],
      ['another organization\'s', ALICE_ORG, (f: OwnerFixtures) => f.bobOrg],
    ])('answers 404, not 409, for %s non-empty list', async (_label, orgId, listId) => {
      const response = await send(ctx.app, 'delete', `${base(orgId)}/lists/${listId(ctx.fixtures)}.json`, ALICE).expect(404);

      expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
    });
  });
});
