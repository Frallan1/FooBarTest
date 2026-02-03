'use client';

import { useEffect, useMemo, useState } from 'react';
import AddItemRow, { AddItemValues } from '../../components/AddItemRow';
import ItemGroupList from '../../components/ItemGroupList';
import ListSelector from '../../components/ListSelector';
import {
  CATEGORY_OPTIONS,
  GroceryCategory,
  GroceryItemDto,
  GroceryListDto,
  PatchItemRequest
} from '../../lib/types';
import {
  clearChecked,
  createItem,
  createList,
  deleteItem as apiDeleteItem,
  getItems,
  getLists,
  patchItem,
  uncheckAll
} from '../../lib/api';
import {
  deleteItemLocal,
  enqueueOutbox,
  getItemsLocal,
  getListsLocal,
  getOutbox,
  deleteOutboxItem,
  replaceListId,
  setItemsLocal,
  setListsLocal,
  upsertItemLocal
} from '../../lib/idb';

const DEFAULT_LIST_NAME = 'This Week';

type SyncResult = {
  processed: number;
  failed: number;
};

export default function GroceryPage() {
  const [lists, setLists] = useState<GroceryListDto[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [items, setItems] = useState<GroceryItemDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    const handleOnline = () => setOffline(false);
    const handleOffline = () => setOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('sw-update', () => setUpdateAvailable(true));
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    refreshPendingCount();
  }, []);

  useEffect(() => {
    loadLists();
  }, [offline]);

  useEffect(() => {
    if (selectedListId) {
      loadItems(selectedListId);
    }
  }, [selectedListId, offline]);

  useEffect(() => {
    if (!offline) {
      syncOutbox();
    }
  }, [offline]);

  const groupedItems = useMemo(() => {
    const groups: Record<GroceryCategory, GroceryItemDto[]> = {
      Produce: [],
      Dairy: [],
      Pantry: [],
      MeatFish: [],
      Frozen: [],
      Snacks: [],
      Household: [],
      Other: []
    };
    items.forEach((item) => {
      groups[item.category].push(item);
    });
    return groups;
  }, [items]);

  async function refreshPendingCount() {
    const outbox = await getOutbox();
    setPendingCount(outbox.length);
  }

  async function loadLists() {
    setLoading(true);
    setError(null);
    try {
      const localLists = await getListsLocal();
      if (localLists.length > 0) {
        setLists(localLists);
        if (!selectedListId) {
          setSelectedListId(localLists[0].id);
        }
      }

      if (!offline) {
        const remote = await getLists();
        setLists(remote);
        await setListsLocal(remote);
        if (!selectedListId && remote.length > 0) {
          setSelectedListId(remote[0].id);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load lists.');
    } finally {
      setLoading(false);
    }
  }

  async function loadItems(listId: string) {
    setLoading(true);
    setError(null);
    try {
      const localItems = await getItemsLocal(listId);
      if (localItems.length > 0) {
        setItems(localItems);
      } else {
        setItems([]);
      }
      if (!offline) {
        const remote = await getItems(listId);
        setItems(remote);
        await setItemsLocal(listId, remote);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load items.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateList() {
    setError(null);
    if (offline) {
      const tempId = "temp-" + Date.now();
      const newList: GroceryListDto = {
        id: tempId,
        name: DEFAULT_LIST_NAME,
        createdAtUtc: new Date().toISOString(),
        updatedAtUtc: new Date().toISOString(),
        eTag: null
      };
      setLists((prev) => [newList, ...prev]);
      await setListsLocal([newList, ...lists]);
      setSelectedListId(tempId);
      await enqueueOutbox({
        type: 'create-list',
        payload: { tempId, name: DEFAULT_LIST_NAME },
        createdAt: new Date().toISOString()
      });
      await refreshPendingCount();
      return;
    }

    const created = await createList({ name: DEFAULT_LIST_NAME });
    const updated = [created, ...lists];
    setLists(updated);
    await setListsLocal(updated);
    setSelectedListId(created.id);
  }

  async function handleAddItem(values: AddItemValues) {
    if (!selectedListId) return;
    const tempId = "temp-" + Date.now();
    const newItem: GroceryItemDto = {
      id: tempId,
      listId: selectedListId,
      name: values.name,
      quantity: values.quantity ?? null,
      unit: values.unit ?? null,
      category: values.category ?? 'Other',
      checked: false,
      createdAtUtc: new Date().toISOString(),
      updatedAtUtc: new Date().toISOString(),
      eTag: null
    };

    setItems((prev) => [newItem, ...prev]);
    await upsertItemLocal(newItem);

    if (offline) {
      await enqueueOutbox({
        type: 'create-item',
        payload: { listId: selectedListId, tempId, values },
        createdAt: new Date().toISOString()
      });
      await refreshPendingCount();
      return;
    }

    const created = await createItem(selectedListId, {
      name: values.name,
      quantity: values.quantity,
      unit: values.unit,
      category: values.category
    });

    setItems((prev) => prev.filter((i) => i.id !== tempId).concat(created));
    await deleteItemLocal(selectedListId, tempId);
    await upsertItemLocal(created);
  }

  async function handleToggle(item: GroceryItemDto) {
    const updated: GroceryItemDto = { ...item, checked: !item.checked, updatedAtUtc: new Date().toISOString() };
    setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
    await upsertItemLocal(updated);

    if (item.id.startsWith('temp-')) {
      return;
    }

    if (offline) {
      await enqueueOutbox({
        type: 'patch-item',
        payload: { itemId: item.id, patch: { checked: updated.checked } },
        createdAt: new Date().toISOString()
      });
      await refreshPendingCount();
      return;
    }

    await patchItem(item.id, { checked: updated.checked });
  }

  async function handleDelete(item: GroceryItemDto) {
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    await deleteItemLocal(item.listId, item.id);

    if (offline) {
      await enqueueOutbox({
        type: 'delete-item',
        payload: { itemId: item.id },
        createdAt: new Date().toISOString()
      });
      await refreshPendingCount();
      return;
    }

    await apiDeleteItem(item.id);
  }

  async function handleClearChecked() {
    if (!selectedListId) return;
    const remaining = items.filter((i) => !i.checked);
    setItems(remaining);
    await setItemsLocal(selectedListId, remaining);

    if (offline) {
      await enqueueOutbox({
        type: 'clear-checked',
        payload: { listId: selectedListId },
        createdAt: new Date().toISOString()
      });
      await refreshPendingCount();
      return;
    }

    await clearChecked(selectedListId);
  }

  async function handleUncheckAll() {
    if (!selectedListId) return;
    const updated = items.map((item) => ({ ...item, checked: false, updatedAtUtc: new Date().toISOString() }));
    setItems(updated);
    await setItemsLocal(selectedListId, updated);

    if (offline) {
      await enqueueOutbox({
        type: 'uncheck-all',
        payload: { listId: selectedListId },
        createdAt: new Date().toISOString()
      });
      await refreshPendingCount();
      return;
    }

    await uncheckAll(selectedListId);
  }

  async function syncOutbox() {
    const outbox = await getOutbox();
    if (outbox.length === 0) return { processed: 0, failed: 0 } as SyncResult;

    let processed = 0;
    let failed = 0;
    const listIdMap = new Map<string, string>();

    for (const entry of outbox) {
      try {
        if (!navigator.onLine) break;
        switch (entry.type) {
          case 'create-list': {
            const created = await createList({ name: entry.payload.name || DEFAULT_LIST_NAME });
            const oldId = entry.payload.tempId;
            await replaceListId(oldId, created.id, created.name);
            if (selectedListId === oldId) setSelectedListId(created.id);
            setLists((prev) =>
              prev.map((list) => (list.id === oldId ? { ...list, id: created.id, name: created.name } : list))
            );
            if (selectedListId === oldId) {
              setItems((prev) => prev.map((item) => ({ ...item, listId: created.id })));
            }
            listIdMap.set(oldId, created.id);
            break;
          }
          case 'create-item': {
            const { listId, tempId, values } = entry.payload;
            const resolvedListId = listIdMap.get(listId) || listId;
            const created = await createItem(resolvedListId, {
              name: values.name,
              quantity: values.quantity,
              unit: values.unit,
              category: values.category
            });
            await deleteItemLocal(resolvedListId, tempId);
            await upsertItemLocal(created);
            setItems((prev) => prev.filter((i) => i.id !== tempId).concat(created));
            break;
          }
          case 'patch-item': {
            const { itemId, patch } = entry.payload;
            await patchItem(itemId, patch as PatchItemRequest);
            break;
          }
          case 'delete-item': {
            const { itemId } = entry.payload;
            await apiDeleteItem(itemId);
            break;
          }
          case 'clear-checked': {
            await clearChecked(entry.payload.listId);
            break;
          }
          case 'uncheck-all': {
            await uncheckAll(entry.payload.listId);
            break;
          }
        }
        if (entry.id != null) {
          await deleteOutboxItem(entry.id);
        }
        processed++;
      } catch {
        failed++;
        break;
      }
    }

    await refreshPendingCount();
    return { processed, failed };
  }

  function handleUpdate() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        reg?.waiting?.postMessage({ type: 'SKIP_WAITING' });
      });
    }
  }

  return (
    <main>
      <div className="container">
        <div className="header">
          <h1 className="title">Grocery Together</h1>
          <div className="status">
            <span className={"badge"}>{offline ? 'Offline' : 'Online'}</span>
            <span className="badge">Pending sync: {pendingCount}</span>
          </div>
        </div>

        <div className="panel">
          <ListSelector
            lists={lists}
            selectedId={selectedListId}
            onSelect={setSelectedListId}
            onCreate={handleCreateList}
            loading={loading}
          />

          <div className="action-bar">
            <button type="button" className="secondary" onClick={handleClearChecked} disabled={!selectedListId || loading}>
              Clear checked
            </button>
            <button type="button" className="secondary" onClick={handleUncheckAll} disabled={!selectedListId || loading}>
              Uncheck all
            </button>
            <button type="button" onClick={() => syncOutbox()} disabled={offline}>
              Force sync
            </button>
          </div>

          <AddItemRow onAdd={handleAddItem} disabled={!selectedListId || loading} />

          {error && <p>{error}</p>}

          {CATEGORY_OPTIONS.map((category) => (
            <ItemGroupList
              key={category}
              category={category}
              items={groupedItems[category]}
              onToggle={handleToggle}
              onDelete={handleDelete}
              disabled={loading}
            />
          ))}
        </div>
      </div>

      {updateAvailable && (
        <div className="toast">
          <span>Update available</span>
          <button type="button" onClick={handleUpdate}>
            Reload
          </button>
        </div>
      )}
    </main>
  );
}
