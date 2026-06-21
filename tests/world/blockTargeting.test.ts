import { describe, expect, it } from "vitest";

import { raycastChunk } from "@/world/blockTargeting";
import { CHUNK_SIZE } from "@/world/constants";
import { createChunk } from "@/world/terrain";

describe("block targeting", () => {
  it("finds the first solid block along a ray", () => {
    const chunk = createAirChunk();
    chunk.setBlock(4, 5, 6, "grass");
    chunk.setBlock(4, 5, 7, "stone");

    const target = raycastChunk(chunk, {
      origin: { x: 4.5, y: 5.5, z: 10 },
      direction: { x: 0, y: 0, z: -1 },
      maxDistance: 8
    });

    expect(target).toEqual({
      position: { x: 4, y: 5, z: 7 },
      adjacentPosition: { x: 4, y: 5, z: 8 },
      normal: { x: 0, y: 0, z: 1 },
      block: "stone",
      distance: 2
    });
  });

  it("ignores air blocks", () => {
    const chunk = createAirChunk();

    expect(
      raycastChunk(chunk, {
        origin: { x: 4.5, y: 5.5, z: 10 },
        direction: { x: 0, y: 0, z: -1 },
        maxDistance: 8
      })
    ).toBeUndefined();
  });
});

function createAirChunk() {
  return createChunk(
    { x: 0, y: 0, z: 0 },
    Array.from({ length: CHUNK_SIZE * CHUNK_SIZE * CHUNK_SIZE }, () => "air")
  );
}
