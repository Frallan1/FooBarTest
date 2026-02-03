import {
  ApiError,
  CreateItemRequest,
  CreateListRequest,
  GroceryItemDto,
  GroceryListDto,
  PatchItemRequest
} from './types';

const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || '/api';

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let body: ApiError | null = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    const message = body?.error?.message || `Request failed (${res.status})`;
    throw new Error(message);
  }
  if (res.status === 204) {
    return null as T;
  }
  return (await res.json()) as T;
}

export async function getLists(): Promise<GroceryListDto[]> {
  const res = await fetch(`${baseUrl}/grocery/lists`, { cache: 'no-store' });
  return handle<GroceryListDto[]>(res);
}

export async function createList(body: CreateListRequest): Promise<GroceryListDto> {
  const res = await fetch(`${baseUrl}/grocery/lists`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return handle<GroceryListDto>(res);
}

export async function getItems(listId: string): Promise<GroceryItemDto[]> {
  const res = await fetch(`${baseUrl}/grocery/lists/${listId}/items`, { cache: 'no-store' });
  return handle<GroceryItemDto[]>(res);
}

export async function createItem(listId: string, body: CreateItemRequest): Promise<GroceryItemDto> {
  const res = await fetch(`${baseUrl}/grocery/lists/${listId}/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return handle<GroceryItemDto>(res);
}

export async function patchItem(itemId: string, body: PatchItemRequest): Promise<GroceryItemDto> {
  const res = await fetch(`${baseUrl}/grocery/items/${itemId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return handle<GroceryItemDto>(res);
}

export async function deleteItem(itemId: string): Promise<void> {
  const res = await fetch(`${baseUrl}/grocery/items/${itemId}`, { method: 'DELETE' });
  return handle<void>(res);
}

export async function clearChecked(listId: string): Promise<{ cleared: number }> {
  const res = await fetch(`${baseUrl}/grocery/lists/${listId}/clear-checked`, { method: 'POST' });
  return handle<{ cleared: number }>(res);
}

export async function uncheckAll(listId: string): Promise<{ updated: number }> {
  const res = await fetch(`${baseUrl}/grocery/lists/${listId}/uncheck-all`, { method: 'POST' });
  return handle<{ updated: number }>(res);
}
