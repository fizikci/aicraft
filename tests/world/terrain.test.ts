import { describe, expect, it } from "vitest";

import { CHUNK_SIZE } from "@/world/constants";
import { generateChunk, terrainHeight, type BlockId } from "@/world/terrain";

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

  it("layers dirt below grass and stone below dirt", () => {
    const chunk = generateChunk({ seed: "layered", coord: { x: 0, y: 0, z: 0 } });
    const column = columnBlocks(chunk.blocks, 0, 0);
    const grassY = column.findIndex((block) => block === "grass");

    expect(grassY).toBeGreaterThan(2);
    expect(column[grassY - 1]).toBe("dirt");
    expect(column[grassY - 3]).toBe("stone");
  });

  it("keeps the spawn area broad and walkable", () => {
    const heights: number[] = [];

    for (let x = -12; x <= 12; x += 1) {
      for (let z = -12; z <= 12; z += 1) {
        heights.push(terrainHeight("walkable-spawn", x, z));
      }
    }

    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(2);
  });

  it("usually changes neighboring plain heights gradually", () => {
    const sharpSteps: number[] = [];

    for (let x = -16; x < 16; x += 1) {
      for (let z = -16; z < 16; z += 1) {
        const height = terrainHeight("smooth-plains", x, z);
        sharpSteps.push(Math.abs(height - terrainHeight("smooth-plains", x + 1, z)));
        sharpSteps.push(Math.abs(height - terrainHeight("smooth-plains", x, z + 1)));
      }
    }

    expect(sharpSteps.filter((step) => step > 1)).toHaveLength(0);
  });

  it("creates visible hill and mountain height variation away from spawn", () => {
    const heights = new Set<number>();

    for (let x = -128; x <= 128; x += 1) {
      for (let z = -128; z <= 128; z += 1) {
        if (Math.hypot(x, z) < 60) {
          continue;
        }

        heights.add(terrainHeight("mountainous", x, z));
      }
    }

    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThanOrEqual(6);
    expect(Math.max(...heights)).toBeGreaterThanOrEqual(11);
  });

  it("can expose stone on high terrain", () => {
    const chunk = findChunkWithExposedStone("rocky-ridges");

    expect(chunk.blocks).toContain("stone");
    expect(hasExposedStone(chunk.blocks)).toBe(true);
  });

  it("places deterministic trees with wood trunks and leaves", () => {
    const seed = "forest";
    const coord = findChunkWithTree(seed);
    const first = generateChunk({ seed, coord });
    const second = generateChunk({ seed, coord });

    expect(second.blocks).toEqual(first.blocks);
    expect(first.blocks).toContain("wood");
    expect(first.blocks).toContain("leaves");
  });
});

function columnBlocks(blocks: BlockId[], x: number, z: number): BlockId[] {
  return Array.from({ length: CHUNK_SIZE }, (_, y) => {
    const index = y * CHUNK_SIZE * CHUNK_SIZE + z * CHUNK_SIZE + x;
    return blocks[index] ?? "air";
  });
}

function hasExposedStone(blocks: BlockId[]): boolean {
  for (let y = 0; y < CHUNK_SIZE - 1; y += 1) {
    for (let z = 0; z < CHUNK_SIZE; z += 1) {
      for (let x = 0; x < CHUNK_SIZE; x += 1) {
        const index = y * CHUNK_SIZE * CHUNK_SIZE + z * CHUNK_SIZE + x;
        const above = index + CHUNK_SIZE * CHUNK_SIZE;

        if (blocks[index] === "stone" && blocks[above] === "air") {
          return true;
        }
      }
    }
  }

  return false;
}

function findChunkWithTree(seed: string): { x: number; y: number; z: number } {
  for (let z = -4; z <= 4; z += 1) {
    for (let x = -4; x <= 4; x += 1) {
      const chunk = generateChunk({ seed, coord: { x, y: 0, z } });

      if (chunk.blocks.includes("wood") && chunk.blocks.includes("leaves")) {
        return { x, y: 0, z };
      }
    }
  }

  throw new Error("Expected deterministic test seed to produce a tree nearby");
}

function findChunkWithExposedStone(seed: string) {
  for (let z = -8; z <= 8; z += 1) {
    for (let x = -8; x <= 8; x += 1) {
      if (Math.hypot(x * CHUNK_SIZE, z * CHUNK_SIZE) < 48) {
        continue;
      }

      const chunk = generateChunk({ seed, coord: { x, y: 0, z } });

      if (hasExposedStone(chunk.blocks)) {
        return chunk;
      }
    }
  }

  throw new Error("Expected deterministic test seed to produce exposed stone");
}
