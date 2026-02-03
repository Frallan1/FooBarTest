export type GroceryListDto = {
  id: string;
  name: string;
  createdAtUtc: string;
  updatedAtUtc: string;
  eTag?: string | null;
};

export type GroceryItemDto = {
  id: string;
  listId: string;
  name: string;
  quantity?: number | null;
  unit?: string | null;
  category: GroceryCategory;
  checked: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
  eTag?: string | null;
};

export type GroceryCategory =
  | 'Produce'
  | 'Dairy'
  | 'Pantry'
  | 'MeatFish'
  | 'Frozen'
  | 'Snacks'
  | 'Household'
  | 'Other';

export const CATEGORY_OPTIONS: GroceryCategory[] = [
  'Produce',
  'Dairy',
  'Pantry',
  'MeatFish',
  'Frozen',
  'Snacks',
  'Household',
  'Other'
];

export type CreateListRequest = {
  name?: string;
};

export type CreateItemRequest = {
  name: string;
  quantity?: number;
  unit?: string;
  category?: GroceryCategory;
};

export type PatchItemRequest = Partial<{
  name: string;
  quantity: number | null;
  unit: string | null;
  category: GroceryCategory;
  checked: boolean;
}>;

export type ApiError = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};
