import { describe, expect, it } from "vitest";

import { CHUNK_SIZE } from "@/world/constants";
import {
  blockTextureTile,
  generateChunkMeshData,
  TEXTURE_TILES
} from "@/world/chunkMesh";
import { createChunk, generateChunk } from "@/world/terrain";

describe("chunk mesh generation", () => {
  it("produces non-empty mesh data for a generated chunk", () => {
    const chunk = generateChunk({ seed: "meshable", coord: { x: 0, y: 0, z: 0 } });

    const mesh = generateChunkMeshData(chunk);

    expect(mesh.faceCount).toBeGreaterThan(0);
    expect(mesh.positions.length).toBeGreaterThan(0);
    expect(mesh.normals.length).toBe(mesh.positions.length);
    expect(mesh.colors.length).toBe(mesh.positions.length);
    expect(mesh.uvs.length).toBe((mesh.positions.length / 3) * 2);
    expect(mesh.indices.length).toBeGreaterThan(0);
  });

  it("does not emit faces for air blocks", () => {
    const chunk = createChunkWithBlocks();

    const mesh = generateChunkMeshData(chunk);

    expect(mesh.faceCount).toBe(0);
    expect(mesh.positions).toEqual([]);
    expect(mesh.normals).toEqual([]);
    expect(mesh.colors).toEqual([]);
    expect(mesh.uvs).toEqual([]);
    expect(mesh.indices).toEqual([]);
  });

  it("culls faces between adjacent solid blocks", () => {
    const chunk = createChunkWithBlocks();
    chunk.setBlock(1, 1, 1, "stone");
    chunk.setBlock(2, 1, 1, "stone");

    const mesh = generateChunkMeshData(chunk);

    expect(mesh.faceCount).toBe(10);
    expect(mesh.positions).toHaveLength(10 * 4 * 3);
    expect(mesh.indices).toHaveLength(10 * 2 * 3);
  });

  it("maps textured block faces to distinct atlas tiles", () => {
    expect(blockTextureTile("grass", [0, 1, 0])).toBe("grass_top");
    expect(blockTextureTile("grass", [1, 0, 0])).toBe("grass_side");
    expect(blockTextureTile("stone", [0, 1, 0])).toBe("stone");
    expect(blockTextureTile("wood", [0, 1, 0])).toBe("wood_top");
    expect(blockTextureTile("wood", [1, 0, 0])).toBe("wood_side");
    expect(blockTextureTile("leaves", [1, 0, 0])).toBe("leaves");
    expect(blockTextureTile("planks", [1, 0, 0])).toBe("planks");
    expect(blockTextureTile("crafting_table", [1, 0, 0])).toBe(
      "crafting_table"
    );
    expect(new Set(Object.values(TEXTURE_TILES).map(({ x, y }) => `${x}:${y}`)).size)
      .toBe(Object.keys(TEXTURE_TILES).length);
  });
});

function createChunkWithBlocks() {
  return createChunk(
    { x: 0, y: 0, z: 0 },
    Array.from({ length: CHUNK_SIZE * CHUNK_SIZE * CHUNK_SIZE }, () => "air")
  );
}
