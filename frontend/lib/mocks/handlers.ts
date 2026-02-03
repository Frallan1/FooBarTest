import { http, HttpResponse } from 'msw';
import { GroceryItemDto, GroceryListDto } from '../types';

const now = new Date().toISOString();

let lists: GroceryListDto[] = [
  { id: 'list-1', name: 'This Week', createdAtUtc: now, updatedAtUtc: now, eTag: 'mock-etag-1' }
];

let items: Record<string, GroceryItemDto[]> = {
  'list-1': [
    {
      id: 'item-1',
      listId: 'list-1',
      name: 'Avocados',
      quantity: 3,
      unit: null,
      category: 'Produce',
      checked: false,
      createdAtUtc: now,
      updatedAtUtc: now,
      eTag: 'mock-etag-1'
    },
    {
      id: 'item-2',
      listId: 'list-1',
      name: 'Greek yogurt',
      quantity: 1,
      unit: 'tub',
      category: 'Dairy',
      checked: true,
      createdAtUtc: now,
      updatedAtUtc: now,
      eTag: 'mock-etag-2'
    }
  ]
};

function json<T extends Record<string, unknown> | unknown[]>(data: T, status = 200) {
  return HttpResponse.json(data, { status });
}

export const handlers = [
  http.get('*/api/grocery/lists', () => {
    return json(lists);
  }),
  http.post('*/api/grocery/lists', async ({ request }) => {
    const body = (await request.json()) as { name?: string };
    const created: GroceryListDto = {
      id: `list-${Date.now()}`,
      name: body?.name?.trim() || 'This Week',
      createdAtUtc: new Date().toISOString(),
      updatedAtUtc: new Date().toISOString(),
      eTag: `mock-etag-${Date.now()}`
    };
    lists = [created, ...lists];
    items[created.id] = [];
    return json(created, 201);
  }),
  http.get('*/api/grocery/lists/:listId/items', ({ params }) => {
    const { listId } = params as { listId: string };
    return json(items[listId] ?? []);
  }),
  http.post('*/api/grocery/lists/:listId/items', async ({ params, request }) => {
    const { listId } = params as { listId: string };
    const body = (await request.json()) as { name: string; quantity?: number; unit?: string; category?: GroceryItemDto['category'] };
    const created: GroceryItemDto = {
      id: `item-${Date.now()}`,
      listId,
      name: body.name,
      quantity: body.quantity ?? null,
      unit: body.unit ?? null,
      category: body.category ?? 'Other',
      checked: false,
      createdAtUtc: new Date().toISOString(),
      updatedAtUtc: new Date().toISOString(),
      eTag: `mock-etag-${Date.now()}`
    };
    items[listId] = [created, ...(items[listId] ?? [])];
    return json(created, 201);
  }),
  http.patch('*/api/grocery/items/:itemId', async ({ params, request }) => {
    const { itemId } = params as { itemId: string };
    const patch = (await request.json()) as Partial<GroceryItemDto>;
    const entry = Object.entries(items).find(([, listItems]) => listItems.some((i) => i.id === itemId));
    if (!entry) return json({ error: { code: 'not_found', message: 'Item not found.' } }, 404);
    const [listId, listItems] = entry;
    const updated = listItems.map((item) =>
      item.id === itemId ? { ...item, ...patch, updatedAtUtc: new Date().toISOString() } : item
    );
    items[listId] = updated;
    const item = updated.find((i) => i.id === itemId)!;
    return json(item);
  }),
  http.delete('*/api/grocery/items/:itemId', ({ params }) => {
    const { itemId } = params as { itemId: string };
    const entry = Object.entries(items).find(([, listItems]) => listItems.some((i) => i.id === itemId));
    if (!entry) return new HttpResponse(null, { status: 404 });
    const [listId, listItems] = entry;
    items[listId] = listItems.filter((i) => i.id !== itemId);
    return new HttpResponse(null, { status: 204 });
  }),
  http.post('*/api/grocery/lists/:listId/clear-checked', ({ params }) => {
    const { listId } = params as { listId: string };
    const listItems = items[listId] ?? [];
    const remaining = listItems.filter((i) => !i.checked);
    const cleared = listItems.length - remaining.length;
    items[listId] = remaining;
    return json({ cleared });
  }),
  http.post('*/api/grocery/lists/:listId/uncheck-all', ({ params }) => {
    const { listId } = params as { listId: string };
    const listItems = items[listId] ?? [];
    items[listId] = listItems.map((i) => ({ ...i, checked: false, updatedAtUtc: new Date().toISOString() }));
    return json({ updated: listItems.length });
  })
];
