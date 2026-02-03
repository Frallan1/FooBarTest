'use client';

import { GroceryCategory, GroceryItemDto } from '../lib/types';
import ItemRow from './ItemRow';

type Props = {
  category: GroceryCategory;
  items: GroceryItemDto[];
  onToggle: (item: GroceryItemDto) => void;
  onDelete: (item: GroceryItemDto) => void;
  disabled?: boolean;
};

export default function ItemGroupList({ category, items, onToggle, onDelete, disabled }: Props) {
  if (items.length === 0) return null;
  return (
    <div className="category-group">
      <div className="category-title">{category}</div>
      {items.map((item) => (
        <ItemRow key={item.id} item={item} onToggle={onToggle} onDelete={onDelete} disabled={disabled} />
      ))}
    </div>
  );
}
