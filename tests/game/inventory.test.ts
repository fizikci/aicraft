import { describe, expect, it } from "vitest";

import {
  addInventoryItem,
  canPlaceSelectedBlock,
  consumeSelectedBlock,
  createInventory,
  itemCount,
  minedBlockToInventoryItem,
  selectBlock
} from "@/game/inventory";

describe("inventory", () => {
  it("adds mined resource blocks to item counts", () => {
    let inventory = createInventory();
    const mined = minedBlockToInventoryItem("wood");

    if (mined !== undefined) {
      inventory = addInventoryItem(inventory, mined);
    }

    expect(itemCount(inventory, "wood")).toBe(1);
  });

  it("does not add air to inventory", () => {
    expect(minedBlockToInventoryItem("air")).toBeUndefined();
  });

  it("selects and consumes placeable blocks", () => {
    const inventory = selectBlock(createInventory({ stone: 2 }), "stone");

    expect(canPlaceSelectedBlock(inventory)).toBe(true);

    const result = consumeSelectedBlock(inventory);

    expect(result.changed).toBe(true);
    expect(itemCount(result.inventory, "stone")).toBe(1);
  });

  it("cannot consume a selected block that is not in inventory", () => {
    const inventory = selectBlock(createInventory(), "planks");

    expect(consumeSelectedBlock(inventory)).toEqual({
      changed: false,
      inventory
    });
  });
});
