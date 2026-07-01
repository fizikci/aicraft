import { describe, expect, it } from "vitest";

import { CHUNK_SIZE } from "@/world/constants";
import {
  chunkId,
  horizontalNeighborCoords,
  localBlockCoord,
  worldToChunkCoord
} from "@/world/coordinates";

describe("world coordinates", () => {
  it("maps positive, zero, boundary, and negative world coordinates to chunk coordinates", () => {
    expect(worldToChunkCoord(0)).toBe(0);
    expect(worldToChunkCoord(1)).toBe(0);
    expect(worldToChunkCoord(CHUNK_SIZE - 1)).toBe(0);
    expect(worldToChunkCoord(CHUNK_SIZE)).toBe(1);
    expect(worldToChunkCoord(CHUNK_SIZE + 1)).toBe(1);
    expect(worldToChunkCoord(-1)).toBe(-1);
    expect(worldToChunkCoord(-CHUNK_SIZE)).toBe(-1);
    expect(worldToChunkCoord(-CHUNK_SIZE - 1)).toBe(-2);
  });

  it("maps world coordinates to local block coordinates inside chunk bounds", () => {
    expect(localBlockCoord(0)).toBe(0);
    expect(localBlockCoord(CHUNK_SIZE - 1)).toBe(CHUNK_SIZE - 1);
    expect(localBlockCoord(CHUNK_SIZE)).toBe(0);
    expect(localBlockCoord(-1)).toBe(CHUNK_SIZE - 1);
    expect(localBlockCoord(-CHUNK_SIZE)).toBe(0);
    expect(localBlockCoord(-CHUNK_SIZE - 1)).toBe(CHUNK_SIZE - 1);
    expect(localBlockCoord(8.16)).toBe(8);
    expect(localBlockCoord(CHUNK_SIZE + 0.75)).toBe(0);
    expect(localBlockCoord(-0.25)).toBe(CHUNK_SIZE - 1);
  });

  it("builds stable chunk ids from chunk coordinates", () => {
    expect(chunkId({ x: 0, y: 0, z: 0 })).toBe("0:0:0");
    expect(chunkId({ x: 12, y: -1, z: 3 })).toBe("12:-1:3");
    expect(chunkId({ x: -4, y: 2, z: -99 })).toBe("-4:2:-99");
  });

  it("derives neighboring chunk coordinates in the four horizontal directions", () => {
    expect(horizontalNeighborCoords({ x: 3, y: 1, z: -2 })).toEqual({
      north: { x: 3, y: 1, z: -3 },
      south: { x: 3, y: 1, z: -1 },
      east: { x: 4, y: 1, z: -2 },
      west: { x: 2, y: 1, z: -2 }
    });
  });
});
