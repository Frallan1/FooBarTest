'use client';

import { GroceryItemDto } from '../lib/types';

type Props = {
  item: GroceryItemDto;
  onToggle: (item: GroceryItemDto) => void;
  onDelete: (item: GroceryItemDto) => void;
  disabled?: boolean;
};

export default function ItemRow({ item, onToggle, onDelete, disabled }: Props) {
  return (
    <div className="item">
      <input
        type="checkbox"
        checked={item.checked}
        onChange={() => onToggle(item)}
        disabled={disabled}
      />
      <div className={`item-name ${item.checked ? 'checked' : ''}`}>
        {item.name}
        {item.quantity != null && (
          <span> · {item.quantity}{item.unit ? ` ${item.unit}` : ''}</span>
        )}
      </div>
      <div className="item-actions">
        <button type="button" onClick={() => onDelete(item)} disabled={disabled}>
          Delete
        </button>
      </div>
    </div>
  );
}
