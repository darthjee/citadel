import type request from 'supertest';
import { ALICE, base, CONTEXTS, createItem, createList, send } from './support/build-todo-test-app.js';
import { ownerKeysIn } from './support/owner-matrix.js';
import { useTodoTestApp } from './support/use-todo-test-app.js';

const LIST_KEYS = ['created_at', 'id', 'name', 'updated_at'];
const SUMMARY_KEYS = ['created_at', 'id', 'items_count', 'name', 'updated_at'];
const DETAIL_KEYS = ['created_at', 'id', 'items', 'name', 'updated_at'];
const ITEM_KEYS = ['created_at', 'description', 'done', 'id', 'updated_at'];
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function keysOf(value: object): string[] {
  return Object.keys(value).sort();
}

// Every 2xx body must be free of owner fields (and `list_id`).
function expectNoOwnerKeys(response: request.Response): void {
  expect(ownerKeysIn(response.body)).toEqual([]);
}

describe('TodoController (e2e)', () => {
  const ctx = useTodoTestApp();

  describe.each(CONTEXTS)('CRUD in the %s context', (_label, orgId) => {
    it('creates, lists, shows, renames and deletes a list with its items', async () => {
      const created = await send(ctx.app, 'post', `${base(orgId)}/lists.json`, ALICE, { name: '  Chores  ' }).expect(201);
      expect(keysOf(created.body)).toEqual(LIST_KEYS);
      expect(created.body.name).toBe('Chores');
      expect(created.body.created_at).toMatch(ISO_TIMESTAMP);
      expectNoOwnerKeys(created);
      const id = created.body.id as number;

      const item = await send(ctx.app, 'post', `${base(orgId)}/lists/${id}/items.json`, ALICE, { description: 'Dishes' })
        .expect(201);
      expect(keysOf(item.body)).toEqual(ITEM_KEYS);
      expect(item.body).toEqual(expect.objectContaining({ description: 'Dishes', done: false }));
      expectNoOwnerKeys(item);

      const index = await send(ctx.app, 'get', `${base(orgId)}/lists.json`, ALICE).expect(200);
      const summary = (index.body as Array<Record<string, unknown>>).find((row) => row.id === id)!;
      expect(keysOf(summary)).toEqual(SUMMARY_KEYS);
      expect(summary.items_count).toBe(1);
      expectNoOwnerKeys(index);

      const show = await send(ctx.app, 'get', `${base(orgId)}/lists/${id}.json`, ALICE).expect(200);
      expect(keysOf(show.body)).toEqual(DETAIL_KEYS);
      expect(show.body.items).toHaveLength(1);
      expect(keysOf(show.body.items[0])).toEqual(ITEM_KEYS);
      expectNoOwnerKeys(show);

      const patchedItem = await send(ctx.app, 'patch', `${base(orgId)}/lists/${id}/items/${item.body.id}.json`, ALICE, {
        done: true,
      }).expect(200);
      expect(patchedItem.body).toEqual(expect.objectContaining({ description: 'Dishes', done: true }));
      expectNoOwnerKeys(patchedItem);

      const renamed = await send(ctx.app, 'patch', `${base(orgId)}/lists/${id}.json`, ALICE, { name: 'Housework' })
        .expect(200);
      expect(keysOf(renamed.body)).toEqual(LIST_KEYS);
      expect(renamed.body.name).toBe('Housework');
      expectNoOwnerKeys(renamed);

      const deletedItem = await send(ctx.app, 'delete', `${base(orgId)}/lists/${id}/items/${item.body.id}.json`, ALICE)
        .expect(204);
      expect(deletedItem.text).toBe('');

      const deletedList = await send(ctx.app, 'delete', `${base(orgId)}/lists/${id}.json`, ALICE).expect(204);
      expect(deletedList.text).toBe('');
      await send(ctx.app, 'get', `${base(orgId)}/lists/${id}.json`, ALICE).expect(404);
    });

    it('serves GET lists.json from the index route (not lists/:id.json)', async () => {
      const response = await send(ctx.app, 'get', `${base(orgId)}/lists.json`, ALICE).expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });

    it('orders lists and items by id', async () => {
      const first = await createList(ctx.app, ALICE, orgId, 'First');
      const second = await createList(ctx.app, ALICE, orgId, 'Second');
      const a = await createItem(ctx.app, ALICE, orgId, first.id, 'a');
      const b = await createItem(ctx.app, ALICE, orgId, first.id, 'b');

      const index = await send(ctx.app, 'get', `${base(orgId)}/lists.json`, ALICE).expect(200);
      const ids = (index.body as Array<{ id: number }>).map((row) => row.id);
      expect(ids).toEqual([...ids].sort((x, y) => x - y));
      expect(ids.indexOf(first.id)).toBeLessThan(ids.indexOf(second.id));

      const show = await send(ctx.app, 'get', `${base(orgId)}/lists/${first.id}.json`, ALICE).expect(200);
      expect((show.body.items as Array<{ id: number }>).map((row) => row.id)).toEqual([a.id, b.id]);
    });
  });
});
