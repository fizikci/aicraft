import { describe, expect, it } from "vitest";

import { craftGrid, craftRecipe, findMatchingRecipe } from "@/game/crafting";
import { createInventory, itemCount } from "@/game/inventory";

describe("crafting", () => {
  it("converts logs to planks", () => {
    const result = craftRecipe(createInventory({ wood: 2 }), "logs_to_planks");

    expect(result.crafted).toBe(true);
    expect(itemCount(result.inventory, "wood")).toBe(1);
    expect(itemCount(result.inventory, "planks")).toBe(4);
  });

  it("crafts a crafting table from planks", () => {
    const result = craftRecipe(
      createInventory({ planks: 4 }),
      "planks_to_crafting_table"
    );

    expect(result.crafted).toBe(true);
    expect(itemCount(result.inventory, "planks")).toBe(0);
    expect(itemCount(result.inventory, "crafting_table")).toBe(1);
  });

  it("matches 2x2 crafting recipes from the player grid", () => {
    const result = craftGrid(createInventory({ wood: 1 }), 2, [
      undefined,
      "wood",
      undefined,
      undefined
    ]);

    expect(result.crafted).toBe(true);
    expect(itemCount(result.inventory, "wood")).toBe(0);
    expect(itemCount(result.inventory, "planks")).toBe(4);
  });

  it("crafts sticks from a vertical plank recipe", () => {
    const result = craftGrid(createInventory({ planks: 2 }), 2, [
      "planks",
      undefined,
      "planks",
      undefined
    ]);

    expect(result.crafted).toBe(true);
    expect(itemCount(result.inventory, "planks")).toBe(0);
    expect(itemCount(result.inventory, "stick")).toBe(4);
  });

  it("crafts stone tools from the 3x3 crafting-table grid", () => {
    const inventory = createInventory({ stone: 8, stick: 5 });
    const pickaxe = craftGrid(inventory, 3, [
      "stone",
      "stone",
      "stone",
      undefined,
      "stick",
      undefined,
      undefined,
      "stick",
      undefined
    ]);

    expect(pickaxe.crafted).toBe(true);
    expect(itemCount(pickaxe.inventory, "stone")).toBe(5);
    expect(itemCount(pickaxe.inventory, "stick")).toBe(3);
    expect(itemCount(pickaxe.inventory, "pickaxe")).toBe(1);

    const sword = craftGrid(pickaxe.inventory, 3, [
      undefined,
      "stone",
      undefined,
      undefined,
      "stone",
      undefined,
      undefined,
      "stick",
      undefined
    ]);

    expect(sword.crafted).toBe(true);
    expect(itemCount(sword.inventory, "sword")).toBe(1);
  });

  it("matches the stone axe recipe in either table corner", () => {
    expect(
      findMatchingRecipe(3, [
        undefined,
        "stone",
        "stone",
        undefined,
        "stone",
        "stick",
        undefined,
        undefined,
        "stick"
      ])?.id
    ).toBe("stone_axe");
  });

  it("does not craft without the required resources", () => {
    const inventory = createInventory({ planks: 3 });

    expect(craftRecipe(inventory, "planks_to_crafting_table")).toEqual({
      crafted: false,
      inventory
    });
  });
});
