import { describe, expect, it } from "vitest";

import { mineBlock, placeBlock } from "@/world/blockEditing";
import { CHUNK_SIZE } from "@/world/constants";
import { createChunk } from "@/world/terrain";
import { WorldStore } from "@/world/worldStore";

describe("block editing", () => {
  it("mining a breakable block changes it to air", () => {
    const chunk = createAirChunk();
    chunk.setBlock(1, 2, 3, "stone");

    expect(mineBlock(chunk, { x: 1, y: 2, z: 3 })).toEqual({ changed: true });
    expect(chunk.getBlock(1, 2, 3)).toBe("air");
  });

  it("mining air is a no-op", () => {
    const chunk = createAirChunk();

    expect(mineBlock(chunk, { x: 1, y: 2, z: 3 })).toEqual({ changed: false });
    expect(chunk.getBlock(1, 2, 3)).toBe("air");
  });

  it("places blocks only into empty cells", () => {
    const chunk = createAirChunk();

    expect(placeBlock(chunk, { x: 1, y: 2, z: 3 }, "dirt")).toEqual({
      changed: true
    });
    expect(chunk.getBlock(1, 2, 3)).toBe("dirt");
    expect(placeBlock(chunk, { x: 1, y: 2, z: 3 }, "stone")).toEqual({
      changed: false
    });
    expect(chunk.getBlock(1, 2, 3)).toBe("dirt");
  });

  it("persists edited chunks through WorldStore", () => {
    const store = new WorldStore({ seed: "edited-through-store" });
    const chunk = store.loadChunk({ x: 0, y: 0, z: 0 });
    chunk.setBlock(1, 2, 3, "stone");

    mineBlock(chunk, { x: 1, y: 2, z: 3 });
    store.saveChunk(chunk);

    expect(store.loadChunk({ x: 0, y: 0, z: 0 }).getBlock(1, 2, 3)).toBe("air");
  });
});

function createAirChunk() {
  return createChunk(
    { x: 0, y: 0, z: 0 },
    Array.from({ length: CHUNK_SIZE * CHUNK_SIZE * CHUNK_SIZE }, () => "air")
  );
}
