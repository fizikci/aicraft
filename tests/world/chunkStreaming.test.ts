import { describe, expect, it } from "vitest";

import {
  chunkCoordFromWorldPosition,
  chunkCoordsAround,
  syncLoadedChunks
} from "@/world/chunkStreaming";
import { CHUNK_SIZE } from "@/world/constants";
import { WorldStore } from "@/world/worldStore";

describe("chunk streaming", () => {
  it("maps player world position to the current chunk coordinate", () => {
    expect(chunkCoordFromWorldPosition({ x: 0, y: 4, z: 0 })).toEqual({
      x: 0,
      y: 0,
      z: 0
    });
    expect(
      chunkCoordFromWorldPosition({ x: CHUNK_SIZE, y: 4, z: -1 })
    ).toEqual({ x: 1, y: 0, z: -1 });
  });

  it("returns horizontal chunk coordinates around a center chunk", () => {
    expect(chunkCoordsAround({ x: 3, y: 0, z: -2 }, 1)).toEqual([
      { x: 2, y: 0, z: -3 },
      { x: 3, y: 0, z: -3 },
      { x: 4, y: 0, z: -3 },
      { x: 2, y: 0, z: -2 },
      { x: 3, y: 0, z: -2 },
      { x: 4, y: 0, z: -2 },
      { x: 2, y: 0, z: -1 },
      { x: 3, y: 0, z: -1 },
      { x: 4, y: 0, z: -1 }
    ]);
  });

  it("loads chunks around the player and unloads distant chunks", () => {
    const store = new WorldStore({ seed: "streaming" });
    const first = syncLoadedChunks(store, new Map(), { x: 0, y: 0, z: 0 }, 1);
    const second = syncLoadedChunks(store, first.chunks, { x: 1, y: 0, z: 0 }, 1);

    expect(first.chunks).toHaveLength(9);
    expect(first.addedIds).toHaveLength(9);
    expect(second.chunks).toHaveLength(9);
    expect(second.removedIds).toEqual(["-1:0:-1", "-1:0:0", "-1:0:1"]);
    expect(second.addedIds).toEqual(["2:0:-1", "2:0:0", "2:0:1"]);
  });

  it("preserves saved edits after a chunk unloads and reloads", () => {
    const store = new WorldStore({ seed: "stream-edits" });
    const loaded = syncLoadedChunks(store, new Map(), { x: 0, y: 0, z: 0 }, 0);
    const chunk = loaded.chunks.get("0:0:0");

    expect(chunk).toBeDefined();
    chunk?.setBlock(1, 2, 3, "air");
    if (chunk !== undefined) {
      store.saveChunk(chunk);
    }

    const away = syncLoadedChunks(store, loaded.chunks, { x: 2, y: 0, z: 0 }, 0);
    const restored = syncLoadedChunks(store, away.chunks, { x: 0, y: 0, z: 0 }, 0);

    expect(restored.chunks.get("0:0:0")?.getBlock(1, 2, 3)).toBe("air");
  });

  it("loads a small view radius within the terrain generation budget", () => {
    const store = new WorldStore({ seed: "stream-budget" });
    const startedAt = performance.now();
    const loaded = syncLoadedChunks(store, new Map(), { x: 0, y: 0, z: 0 }, 2);
    const elapsedMs = performance.now() - startedAt;

    expect(loaded.chunks).toHaveLength(25);
    expect(elapsedMs).toBeLessThan(100);
  });
});
