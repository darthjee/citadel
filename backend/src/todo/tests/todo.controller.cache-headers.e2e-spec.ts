import { ALICE, ALICE_ORG, base, CONTEXTS, send } from './support/build-todo-test-app.js';
import { useTodoTestApp } from './support/use-todo-test-app.js';

describe('TodoController (e2e)', () => {
  const ctx = useTodoTestApp();

  describe('cache headers', () => {
    it.each(CONTEXTS)('marks reads user-scoped in the %s context', async (_label, orgId) => {
      const response = await send(ctx.app, 'get', `${base(orgId)}/lists.json`, ALICE).expect(200);

      expect(response.headers['x-cache-allow']).toBe('true');
      expect(response.headers['x-skip-cache']).toBeUndefined();
      expect(response.headers['cache-control']).toBe('private, no-store');
    });

    it.each([
      ['personal', null, '/todo'],
      ['organization', ALICE_ORG, `/orgs/${ALICE_ORG}/todo`],
    ])('invalidates the owner\'s todo subtree on a write in the %s context', async (_label, orgId, expected) => {
      const created = await send(ctx.app, 'post', `${base(orgId)}/lists.json`, ALICE, { name: 'Cached' }).expect(201);
      expect(created.headers['x-cache-invalidate']).toBe(expected);

      const item = await send(ctx.app, 'post', `${base(orgId)}/lists/${created.body.id}/items.json`, ALICE, {
        description: 'x',
      }).expect(201);
      expect(item.headers['x-cache-invalidate']).toBe(expected);
    });

    it('emits no invalidation on a 404', async () => {
      const response = await send(ctx.app, 'patch', `${base(null)}/lists/999999.json`, ALICE, { name: 'X' }).expect(404);

      expect(response.headers['x-cache-invalidate']).toBeUndefined();
    });
  });
});
