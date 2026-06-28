import {
  addInventoryItem,
  itemCount,
  removeInventoryItem,
  type InventoryItemId,
  type InventoryState
} from "./inventory";

export interface CraftingRecipe {
  id: "logs_to_planks" | "planks_to_crafting_table";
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
    inputs: { wood: 1 },
    output: { item: "planks", count: 4 }
  },
  {
    id: "planks_to_crafting_table",
    inputs: { planks: 4 },
    output: { item: "crafting_table", count: 1 }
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
