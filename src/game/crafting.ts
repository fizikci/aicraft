import {
  addInventoryItem,
  itemCount,
  removeInventoryItem,
  type InventoryItemId,
  type InventoryState
} from "./inventory";

export type CraftingGridSize = 2 | 3;
export type CraftingSlot = InventoryItemId | undefined;

export interface CraftingRecipe {
  id:
    | "logs_to_planks"
    | "planks_to_sticks"
    | "planks_to_crafting_table"
    | "stone_axe"
    | "stone_pickaxe"
    | "stone_sword";
  size: CraftingGridSize;
  pattern: readonly (readonly CraftingSlot[])[];
  inputs: Partial<Record<InventoryItemId, number>>;
  output: {
    item: InventoryItemId;
    count: number;
  };
}

export interface CraftingResult {
  crafted: boolean;
  inventory: InventoryState;
}

export const CRAFTING_RECIPES: readonly CraftingRecipe[] = [
  {
    id: "logs_to_planks",
    size: 2,
    pattern: [["wood"]],
    inputs: { wood: 1 },
    output: { item: "planks", count: 4 }
  },
  {
    id: "planks_to_sticks",
    size: 2,
    pattern: [["planks"], ["planks"]],
    inputs: { planks: 2 },
    output: { item: "stick", count: 4 }
  },
  {
    id: "planks_to_crafting_table",
    size: 2,
    pattern: [
      ["planks", "planks"],
      ["planks", "planks"]
    ],
    inputs: { planks: 4 },
    output: { item: "crafting_table", count: 1 }
  },
  {
    id: "stone_axe",
    size: 3,
    pattern: [
      ["stone", "stone"],
      ["stone", "stick"],
      [undefined, "stick"]
    ],
    inputs: { stone: 3, stick: 2 },
    output: { item: "axe", count: 1 }
  },
  {
    id: "stone_pickaxe",
    size: 3,
    pattern: [
      ["stone", "stone", "stone"],
      [undefined, "stick", undefined],
      [undefined, "stick", undefined]
    ],
    inputs: { stone: 3, stick: 2 },
    output: { item: "pickaxe", count: 1 }
  },
  {
    id: "stone_sword",
    size: 3,
    pattern: [
      [undefined, "stone", undefined],
      [undefined, "stone", undefined],
      [undefined, "stick", undefined]
    ],
    inputs: { stone: 2, stick: 1 },
    output: { item: "sword", count: 1 }
  }
];

export function craftRecipe(
  inventory: InventoryState,
  recipeId: CraftingRecipe["id"]
): CraftingResult {
  const recipe = CRAFTING_RECIPES.find((item) => item.id === recipeId);

  if (recipe === undefined || !canCraftRecipe(inventory, recipe)) {
    return { crafted: false, inventory };
  }

  let nextInventory = inventory;

  for (const [item, count] of Object.entries(recipe.inputs)) {
    nextInventory = removeInventoryItem(
      nextInventory,
      item as InventoryItemId,
      count ?? 0
    );
  }

  return {
    crafted: true,
    inventory: addInventoryItem(
      nextInventory,
      recipe.output.item,
      recipe.output.count
    )
  };
}

export function canCraftRecipe(
  inventory: InventoryState,
  recipe: CraftingRecipe
): boolean {
  return Object.entries(recipe.inputs).every(([item, count]) => {
    return itemCount(inventory, item as InventoryItemId) >= (count ?? 0);
  });
}

export function craftGrid(
  inventory: InventoryState,
  size: CraftingGridSize,
  slots: readonly CraftingSlot[]
): CraftingResult {
  const recipe = findMatchingRecipe(size, slots);

  if (recipe === undefined) {
    return { crafted: false, inventory };
  }

  return craftRecipe(inventory, recipe.id);
}

export function findMatchingRecipe(
  size: CraftingGridSize,
  slots: readonly CraftingSlot[]
): CraftingRecipe | undefined {
  const normalizedSlots = normalizeGrid(size, slots);

  return CRAFTING_RECIPES.find((recipe) => {
    return (
      recipe.size <= size &&
      gridsMatch(normalizedSlots, normalizePattern(recipe.pattern))
    );
  });
}

function gridsMatch(
  slots: readonly CraftingSlot[],
  pattern: readonly CraftingSlot[]
): boolean {
  if (slots.length !== pattern.length) {
    return false;
  }

  return slots.every((slot, index) => slot === pattern[index]);
}

function normalizeGrid(
  size: CraftingGridSize,
  slots: readonly CraftingSlot[]
): CraftingSlot[] {
  const rows: CraftingSlot[][] = [];

  for (let row = 0; row < size; row += 1) {
    rows.push(slots.slice(row * size, row * size + size));
  }

  return normalizePattern(rows);
}

function normalizePattern(
  pattern: readonly (readonly CraftingSlot[])[]
): CraftingSlot[] {
  const occupied: Array<{ row: number; column: number }> = [];

  for (let row = 0; row < pattern.length; row += 1) {
    const patternRow = pattern[row] ?? [];

    for (let column = 0; column < patternRow.length; column += 1) {
      if (patternRow[column] !== undefined) {
        occupied.push({ row, column });
      }
    }
  }

  if (occupied.length === 0) {
    return [];
  }

  const minRow = Math.min(...occupied.map((cell) => cell.row));
  const maxRow = Math.max(...occupied.map((cell) => cell.row));
  const minColumn = Math.min(...occupied.map((cell) => cell.column));
  const maxColumn = Math.max(...occupied.map((cell) => cell.column));
  const normalized: CraftingSlot[] = [];

  for (let row = minRow; row <= maxRow; row += 1) {
    const patternRow = pattern[row] ?? [];

    for (let column = minColumn; column <= maxColumn; column += 1) {
      normalized.push(patternRow[column]);
    }
  }

  return normalized;
}
