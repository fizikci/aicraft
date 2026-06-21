import { describe, expect, it } from "vitest";

import { deserializeChunk, serializeChunk } from "@/world/chunkPersistence";
import { generateChunk } from "@/world/terrain";

describe("chunk persistence", () => {
  it("serializes and deserializes a generated chunk without block changes", () => {
    const chunk = generateChunk({
      seed: "persisted",
      coord: { x: 1, y: 0, z: -2 }
    });

    const restored = deserializeChunk(serializeChunk(chunk));

    expect(restored.coord).toEqual(chunk.coord);
    expect(restored.blocks).toEqual(chunk.blocks);
  });

  it("keeps a modified block after saving and loading", () => {
    const chunk = generateChunk({
      seed: "edited",
      coord: { x: 0, y: 0, z: 0 }
    });

    chunk.setBlock(1, 2, 3, "air");
    const restored = deserializeChunk(serializeChunk(chunk));

    expect(restored.getBlock(1, 2, 3)).toBe("air");
  });

  it("rejects corrupt save data with a recoverable error", () => {
    expect(() =>
      deserializeChunk({
        version: 1,
        coord: { x: 0, y: 0, z: 0 },
        blocks: ["stone", "not-a-block"]
      })
    ).toThrow(/Invalid chunk save data/);
  });
});
