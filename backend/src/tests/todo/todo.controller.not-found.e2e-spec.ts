import { ALICE, base, send, withoutTimestamp } from './support/build-todo-test-app.js';
import { ITEM_NOT_FOUND_CASES, NOT_FOUND_CASES, UNIFORM_404 } from './support/owner-matrix.js';
import { useTodoTestApp } from './support/use-todo-test-app.js';

describe('TodoController (e2e)', () => {
  const ctx = useTodoTestApp();

  describe('the uniform 404 on lists', () => {
    const operations: Array<[string, 'get' | 'patch' | 'delete', object | undefined]> = [
      ['show', 'get', undefined],
      ['rename', 'patch', { name: 'Hijacked' }],
      ['delete', 'delete', undefined],
    ];

    describe.each(operations)('on %s', (_op, method, body) => {
      it.each(NOT_FOUND_CASES)('for $label', async ({ user, orgId, listId }) => {
        const response = await send(ctx.app, method, `${base(orgId)}/lists/${listId(ctx.fixtures)}.json`, user, body)
          .expect(404);

        expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
        expect(response.headers['x-cache-invalidate']).toBeUndefined();
      });
    });

    it.each(NOT_FOUND_CASES)('on item create for $label', async ({ user, orgId, listId }) => {
      const response = await send(ctx.app, 'post', `${base(orgId)}/lists/${listId(ctx.fixtures)}/items.json`, user, {
        description: 'Hijack',
      }).expect(404);

      expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
    });

    it('leaves another owner\'s list untouched', async () => {
      expect(ctx.harness.lists.rows.find((row) => row.id === ctx.fixtures.bobPersonal)?.name).toBe('Bob personal');
    });
  });

  describe('the uniform 404 on items', () => {
    const operations: Array<[string, 'patch' | 'delete', object | undefined]> = [
      ['update', 'patch', { done: true }],
      ['delete', 'delete', undefined],
    ];

    describe.each(operations)('on %s', (_op, method, body) => {
      it.each(ITEM_NOT_FOUND_CASES)('for $label', async ({ orgId, listId, itemId }) => {
        const path = `${base(orgId)}/lists/${listId(ctx.fixtures)}/items/${itemId(ctx.fixtures)}.json`;
        const response = await send(ctx.app, method, path, ALICE, body).expect(404);

        expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
      });

      it.each(NOT_FOUND_CASES)('for a list that is $label', async ({ user, orgId, listId }) => {
        const path = `${base(orgId)}/lists/${listId(ctx.fixtures)}/items/${ctx.fixtures.items.bobOrg}.json`;
        const response = await send(ctx.app, method, path, user, body).expect(404);

        expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
      });
    });

    it('leaves the items untouched', () => {
      const fixtureItems = ctx.harness.items.rows.filter((row) => Object.values(ctx.fixtures.items).includes(row.id));

      expect(fixtureItems).toHaveLength(4);
      expect(fixtureItems.every((row) => row.done === false)).toBe(true);
    });
  });
});
