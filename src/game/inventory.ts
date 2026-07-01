import type { BlockId } from "../world/terrain";

export type PlaceableBlockId = Exclude<BlockId, "air">;
export type ToolItemId = "stick" | "axe" | "pickaxe" | "sword";
export type InventoryItemId = PlaceableBlockId | ToolItemId;

export interface InventoryState {
  items: Partial<Record<InventoryItemId, number>>;
  selectedBlock: PlaceableBlockId;
}

export interface InventoryChangeResult {
  changed: boolean;
  inventory: InventoryState;
}

export const PLACEABLE_BLOCKS: readonly PlaceableBlockId[] = [
  "grass",
  "dirt",
  "stone",
  "wood",
  "leaves",
  "planks",
  "crafting_table"
];

export const CRAFTING_ITEMS: readonly InventoryItemId[] = [
  "wood",
  "planks",
  "stone",
  "stick"
];

export const TOOL_ITEMS: readonly ToolItemId[] = ["axe", "pickaxe", "sword"];

export function createInventory(
  items: Partial<Record<InventoryItemId, number>> = {}
): InventoryState {
  return {
    items: { ...items },
    selectedBlock: "dirt"
  };
}

export function addInventoryItem(
  inventory: InventoryState,
  item: InventoryItemId,
  count = 1
): InventoryState {
  return {
    ...inventory,
    items: {
      ...inventory.items,
      [item]: itemCount(inventory, item) + count
    }
  };
}

export function selectBlock(
  inventory: InventoryState,
  block: PlaceableBlockId
): InventoryState {
  return {
    ...inventory,
    selectedBlock: block
  };
}

export function canPlaceSelectedBlock(inventory: InventoryState): boolean {
  return itemCount(inventory, inventory.selectedBlock) > 0;
}

export function consumeSelectedBlock(
  inventory: InventoryState
): InventoryChangeResult {
  if (!canPlaceSelectedBlock(inventory)) {
    return { changed: false, inventory };
  }

  return {
    changed: true,
    inventory: removeInventoryItem(inventory, inventory.selectedBlock, 1)
  };
}

export function removeInventoryItem(
  inventory: InventoryState,
  item: InventoryItemId,
  count: number
): InventoryState {
  const nextCount = Math.max(0, itemCount(inventory, item) - count);

  return {
    ...inventory,
    items: {
      ...inventory.items,
      [item]: nextCount
    }
  };
}

export function itemCount(
  inventory: InventoryState,
  item: InventoryItemId
): number {
  return inventory.items[item] ?? 0;
}

export function minedBlockToInventoryItem(
  block: BlockId
): InventoryItemId | undefined {
  return block === "air" ? undefined : block;
}
