import type { BlockId } from "../world/terrain";

export type RightClickInteraction = "open_crafting_table" | "place_block";

export function rightClickInteractionForBlock(
  block: BlockId
): RightClickInteraction {
  return block === "crafting_table" ? "open_crafting_table" : "place_block";
}
