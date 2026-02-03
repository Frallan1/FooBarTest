import { GroceryItemDto, GroceryListDto } from './types';

const DB_NAME = 'grocery-pwa';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('lists')) {
        db.createObjectStore('lists', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('items')) {
        const store = db.createObjectStore('items', { keyPath: 'key' });
        store.createIndex('byListId', 'listId', { unique: false });
      }
      if (!db.objectStoreNames.contains('outbox')) {
        db.createObjectStore('outbox', { keyPath: 'id', autoIncrement: true });
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}

function withStore<T>(storeName: string, mode: IDBTransactionMode, fn: (store: IDBObjectStore) => void): Promise<T> {
  return new Promise(async (resolve, reject) => {
    const db = await openDb();
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let result: T | undefined;
    fn(store);
    tx.oncomplete = () => resolve(result as T);
    tx.onerror = () => reject(tx.error);
    (tx as any)._setResult = (value: T) => {
      result = value;
    };
  });
}

function setResult<T>(tx: IDBTransaction, value: T) {
  (tx as any)._setResult(value);
}

export async function getListsLocal(): Promise<GroceryListDto[]> {
  return withStore<GroceryListDto[]>('lists', 'readonly', (store) => {
    const req = store.getAll();
    req.onsuccess = () => setResult(store.transaction!, req.result as GroceryListDto[]);
  });
}

export async function setListsLocal(lists: GroceryListDto[]): Promise<void> {
  return withStore<void>('lists', 'readwrite', (store) => {
    lists.forEach((list) => store.put(list));
  });
}

export async function replaceListId(oldId: string, newId: string, name?: string): Promise<void> {
  const lists = await getListsLocal();
  const list = lists.find((l) => l.id === oldId);
  if (!list) return;
  const updated: GroceryListDto = { ...list, id: newId, name: name || list.name };
  await withStore<void>('lists', 'readwrite', (store) => {
    store.delete(oldId);
    store.put(updated);
  });

  const items = await getItemsLocal(oldId);
  await withStore<void>('items', 'readwrite', (store) => {
    items.forEach((item) => {
      store.delete(`${oldId}:${item.id}`);
      store.put({ ...item, listId: newId, key: `${newId}:${item.id}` });
    });
  });
}

export async function getItemsLocal(listId: string): Promise<GroceryItemDto[]> {
  return withStore<GroceryItemDto[]>('items', 'readonly', (store) => {
    const index = store.index('byListId');
    const req = index.getAll(listId);
    req.onsuccess = () => setResult(store.transaction!, req.result as GroceryItemDto[]);
  });
}

export async function setItemsLocal(listId: string, items: GroceryItemDto[]): Promise<void> {
  return withStore<void>('items', 'readwrite', (store) => {
    items.forEach((item) => store.put({ ...item, key: `${item.listId}:${item.id}` }));
  });
}

export async function upsertItemLocal(item: GroceryItemDto): Promise<void> {
  return withStore<void>('items', 'readwrite', (store) => {
    store.put({ ...item, key: `${item.listId}:${item.id}` });
  });
}

export async function deleteItemLocal(listId: string, itemId: string): Promise<void> {
  return withStore<void>('items', 'readwrite', (store) => {
    store.delete(`${listId}:${itemId}`);
  });
}

export type OutboxItem = {
  id?: number;
  type: 'create-item' | 'patch-item' | 'delete-item' | 'clear-checked' | 'uncheck-all' | 'create-list';
  payload: any;
  createdAt: string;
};

export async function enqueueOutbox(item: OutboxItem): Promise<void> {
  return withStore<void>('outbox', 'readwrite', (store) => {
    store.add(item);
  });
}

export async function getOutbox(): Promise<OutboxItem[]> {
  return withStore<OutboxItem[]>('outbox', 'readonly', (store) => {
    const req = store.getAll();
    req.onsuccess = () => setResult(store.transaction!, req.result as OutboxItem[]);
  });
}

export async function deleteOutboxItem(id: number): Promise<void> {
  return withStore<void>('outbox', 'readwrite', (store) => {
    store.delete(id);
  });
}

export async function clearOutbox(): Promise<void> {
  return withStore<void>('outbox', 'readwrite', (store) => {
    store.clear();
  });
}
