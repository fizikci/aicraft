import {
  itemCount,
  type InventoryItemId,
  type InventoryState,
  type ToolItemId
} from "./inventory";
import type { BlockId } from "../world/terrain";

export interface ToolDefinition {
  id: ToolItemId;
  effect: string;
}

export const TOOL_DEFINITIONS: Record<ToolItemId, ToolDefinition> = {
  stick: {
    id: "stick",
    effect: "crafting ingredient"
  },
  axe: {
    id: "axe",
    effect: "gathers extra wood and leaves"
  },
  pickaxe: {
    id: "pickaxe",
    effect: "gathers extra stone"
  },
  sword: {
    id: "sword",
    effect: "held combat item"
  }
};

export function miningDropCount(
  inventory: InventoryState,
  block: BlockId
): number {
  const tool = preferredToolForBlock(block);

  if (tool === undefined || itemCount(inventory, tool) <= 0) {
    return 1;
  }

  return 2;
}

export function preferredToolForBlock(block: BlockId): ToolItemId | undefined {
  switch (block) {
    case "wood":
    case "leaves":
      return "axe";
    case "stone":
      return "pickaxe";
    default:
      return undefined;
  }
}

export function toolDefinitionForItem(
  item: InventoryItemId
): ToolDefinition | undefined {
  return isToolItem(item) ? TOOL_DEFINITIONS[item] : undefined;
}

function isToolItem(item: InventoryItemId): item is ToolItemId {
  return item in TOOL_DEFINITIONS;
}
