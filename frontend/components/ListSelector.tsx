'use client';

import { GroceryListDto } from '../lib/types';

type Props = {
  lists: GroceryListDto[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
  loading?: boolean;
};

export default function ListSelector({ lists, selectedId, onSelect, onCreate, loading }: Props) {
  return (
    <div className="controls">
      <select value={selectedId} onChange={(e) => onSelect(e.target.value)} disabled={loading}>
        {lists.map((list) => (
          <option key={list.id} value={list.id}>
            {list.name}
          </option>
        ))}
      </select>
      <button type="button" className="secondary" onClick={onCreate} disabled={loading}>
        New List
      </button>
    </div>
  );
}
