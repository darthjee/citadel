import { ALICE, base, createItem, createList, send } from './support/build-todo-test-app.js';
import { useTodoTestApp } from './support/use-todo-test-app.js';
import { expectValidationErrorBody } from '../support/auth/expectations/error-body.js';

describe('TodoController (e2e)', () => {
  const ctx = useTodoTestApp();

  describe('validation', () => {
    const tooLong = 'é'.repeat(256);
    const maxLength = '😀'.repeat(255);
    let listId: number;
    let itemId: number;

    beforeAll(async () => {
      listId = (await createList(ctx.app, ALICE, null, 'Validation')).id;
      itemId = (await createItem(ctx.app, ALICE, null, listId)).id;
    });

    it.each([
      ['an empty name', { name: '' }],
      ['a whitespace-only name', { name: '   ' }],
      ['a 256-code-point name', { name: tooLong }],
      ['a control character', { name: 'a\u0000b' }],
      ['a missing name', {}],
      ['a user_id', { name: 'ok', user_id: 2 }],
      ['an organization_id', { name: 'ok', organization_id: 2 }],
      ['an id', { name: 'ok', id: 5 }],
    ])('answers 400 on list create and rename for %s', async (_label, body) => {
      expectValidationErrorBody(await send(ctx.app, 'post', `${base(null)}/lists.json`, ALICE, body));
      expectValidationErrorBody(await send(ctx.app, 'patch', `${base(null)}/lists/${listId}.json`, ALICE, body));
    });

    it('accepts a 255-code-point name', async () => {
      const response = await send(ctx.app, 'patch', `${base(null)}/lists/${listId}.json`, ALICE, { name: maxLength })
        .expect(200);

      expect(response.body.name).toBe(maxLength);
    });

    it.each([
      ['an empty description', { description: '' }],
      ['a whitespace-only description', { description: ' \t ' }],
      ['a 256-code-point description', { description: tooLong }],
      ['a control character', { description: 'a\nb' }],
      ['a null description', { description: null }],
      ['done: "true"', { description: 'ok', done: 'true' }],
      ['done: 1', { description: 'ok', done: 1 }],
      ['done: null', { description: 'ok', done: null }],
      ['a list_id', { description: 'ok', list_id: 2 }],
      ['a user_id', { description: 'ok', user_id: 2 }],
      ['an organization_id', { description: 'ok', organization_id: 2 }],
      ['an id', { description: 'ok', id: 5 }],
    ])('answers 400 on item create for %s', async (_label, body) => {
      expectValidationErrorBody(await send(ctx.app, 'post', `${base(null)}/lists/${listId}/items.json`, ALICE, body));
    });

    it.each([
      ['{}', {}],
      ['an empty description', { description: '' }],
      ['a 256-code-point description', { description: tooLong }],
      ['a null description', { description: null }],
      ['a null done', { done: null }],
      ['done: "true"', { done: 'true' }],
      ['done: 1', { done: 1 }],
      ['a list_id', { done: true, list_id: 2 }],
      ['an id', { done: true, id: 5 }],
    ])('answers 400 on item update for %s', async (_label, body) => {
      const path = `${base(null)}/lists/${listId}/items/${itemId}.json`;

      expectValidationErrorBody(await send(ctx.app, 'patch', path, ALICE, body));
    });

    it('accepts { done: false } alone on item update', async () => {
      const path = `${base(null)}/lists/${listId}/items/${itemId}.json`;
      await send(ctx.app, 'patch', path, ALICE, { done: true }).expect(200);

      const response = await send(ctx.app, 'patch', path, ALICE, { done: false }).expect(200);

      expect(response.body.done).toBe(false);
    });

    it('accepts a 255-code-point description with done on item create', async () => {
      const response = await send(ctx.app, 'post', `${base(null)}/lists/${listId}/items.json`, ALICE, {
        description: maxLength,
        done: true,
      }).expect(201);

      expect(response.body).toEqual(expect.objectContaining({ description: maxLength, done: true }));
    });
  });
});
