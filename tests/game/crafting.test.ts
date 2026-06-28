import { describe, expect, it } from "vitest";

import { craftRecipe } from "@/game/crafting";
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

  it("does not craft without the required resources", () => {
    const inventory = createInventory({ planks: 3 });

    expect(craftRecipe(inventory, "planks_to_crafting_table")).toEqual({
      crafted: false,
      inventory
    });
  });
});
