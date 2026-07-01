import { describe, expect, it } from "vitest";

import { rightClickInteractionForBlock } from "@/game/blockInteraction";

describe("block interactions", () => {
  it("opens the crafting table UI when right-clicking a crafting table", () => {
    expect(rightClickInteractionForBlock("crafting_table")).toBe(
      "open_crafting_table"
    );
  });

  it("keeps ordinary blocks on the placement path", () => {
    expect(rightClickInteractionForBlock("stone")).toBe("place_block");
    expect(rightClickInteractionForBlock("air")).toBe("place_block");
  });
});
