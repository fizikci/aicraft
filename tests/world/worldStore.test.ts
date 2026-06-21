import { describe, expect, it } from "vitest";

import { WorldStore } from "@/world/worldStore";

describe("WorldStore", () => {
  it("falls back to deterministic generation when chunk data is missing", () => {
    const store = new WorldStore({ seed: "missing-fallback" });

    const first = store.loadChunk({ x: 4, y: 0, z: -1 });
    const second = store.loadChunk({ x: 4, y: 0, z: -1 });

    expect(second.blocks).toEqual(first.blocks);
  });

  it("loads a saved modified chunk instead of regenerating it", () => {
    const store = new WorldStore({ seed: "saved-edit" });
    const chunk = store.loadChunk({ x: 0, y: 0, z: 0 });

    chunk.setBlock(1, 2, 3, "air");
    store.saveChunk(chunk);

    expect(store.loadChunk({ x: 0, y: 0, z: 0 }).getBlock(1, 2, 3)).toBe("air");
  });

  it("saving one chunk does not mutate neighboring chunks", () => {
    const store = new WorldStore({ seed: "neighbor-safety" });
    const edited = store.loadChunk({ x: 0, y: 0, z: 0 });
    const neighborBefore = store.loadChunk({ x: 1, y: 0, z: 0 });
    const neighborBlocksBefore = [...neighborBefore.blocks];

    edited.setBlock(1, 2, 3, "air");
    store.saveChunk(edited);

    expect(store.loadChunk({ x: 1, y: 0, z: 0 }).blocks).toEqual(
      neighborBlocksBefore
    );
  });
});
