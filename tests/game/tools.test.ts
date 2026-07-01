import { describe, expect, it } from "vitest";

import { createInventory } from "@/game/inventory";
import {
  miningDropCount,
  preferredToolForBlock,
  TOOL_DEFINITIONS
} from "@/game/tools";

describe("tools", () => {
  it("defines first tool effects", () => {
    expect(TOOL_DEFINITIONS.axe.effect).toContain("wood");
    expect(TOOL_DEFINITIONS.pickaxe.effect).toContain("stone");
    expect(TOOL_DEFINITIONS.sword.effect).toContain("combat");
  });

  it("uses axe and pickaxe as simple gathering upgrades", () => {
    expect(miningDropCount(createInventory({ axe: 1 }), "wood")).toBe(2);
    expect(miningDropCount(createInventory({ pickaxe: 1 }), "stone")).toBe(2);
    expect(miningDropCount(createInventory(), "stone")).toBe(1);
  });

  it("chooses the preferred tool for mined blocks", () => {
    expect(preferredToolForBlock("wood")).toBe("axe");
    expect(preferredToolForBlock("leaves")).toBe("axe");
    expect(preferredToolForBlock("stone")).toBe("pickaxe");
    expect(preferredToolForBlock("dirt")).toBeUndefined();
  });
});
