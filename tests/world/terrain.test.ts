import { describe, expect, it } from "vitest";

import { CHUNK_SIZE } from "@/world/constants";
import { generateChunk } from "@/world/terrain";

describe("deterministic terrain", () => {
  it("generates identical chunks for the same seed and chunk coordinate", () => {
    const first = generateChunk({ seed: "same-seed", coord: { x: 2, y: 0, z: -3 } });
    const second = generateChunk({ seed: "same-seed", coord: { x: 2, y: 0, z: -3 } });

    expect(second).toEqual(first);
  });

  it("generates different chunks for different seeds at the same coordinate", () => {
    const first = generateChunk({ seed: "seed-a", coord: { x: 0, y: 0, z: 0 } });
    const second = generateChunk({ seed: "seed-b", coord: { x: 0, y: 0, z: 0 } });

    expect(second.blocks).not.toEqual(first.blocks);
  });

  it("always includes a solid ground layer in base chunks", () => {
    const chunk = generateChunk({ seed: "grounded", coord: { x: 0, y: 0, z: 0 } });

    for (let x = 0; x < CHUNK_SIZE; x += 1) {
      for (let z = 0; z < CHUNK_SIZE; z += 1) {
        expect(chunk.getBlock(x, 0, z)).not.toBe("air");
      }
    }
  });
});
