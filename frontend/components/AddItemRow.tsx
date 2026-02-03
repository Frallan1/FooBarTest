'use client';

import { useState } from 'react';
import { CATEGORY_OPTIONS, GroceryCategory } from '../lib/types';

export type AddItemValues = {
  name: string;
  quantity?: number;
  unit?: string;
  category?: GroceryCategory;
};

type Props = {
  onAdd: (values: AddItemValues) => void;
  disabled?: boolean;
};

export default function AddItemRow({ onAdd, disabled }: Props) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');
  const [category, setCategory] = useState<GroceryCategory>('Produce');

  const submit = () => {
    if (!name.trim()) return;
    onAdd({
      name: name.trim(),
      quantity: quantity ? Number(quantity) : undefined,
      unit: unit.trim() || undefined,
      category
    });
    setName('');
    setQuantity('');
    setUnit('');
    setCategory('Produce');
  };

  return (
    <div className="add-row">
      <input
        placeholder="Add item"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        disabled={disabled}
      />
      <input
        placeholder="Qty"
        value={quantity}
        onChange={(e) => setQuantity(e.target.value)}
        type="number"
        min="0"
        step="0.1"
        disabled={disabled}
      />
      <input
        placeholder="Unit"
        value={unit}
        onChange={(e) => setUnit(e.target.value)}
        disabled={disabled}
      />
      <select value={category} onChange={(e) => setCategory(e.target.value as GroceryCategory)} disabled={disabled}>
        {CATEGORY_OPTIONS.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      <button type="button" onClick={submit} disabled={disabled}>
        Add
      </button>
    </div>
  );
}
