import { chunkId, type ChunkCoord, worldToChunkCoord } from "./coordinates";
import type { Chunk } from "./terrain";
import type { WorldStore } from "./worldStore";

export interface WorldPosition {
  x: number;
  y: number;
  z: number;
}

export interface ChunkSyncResult {
  chunks: Map<string, Chunk>;
  addedIds: string[];
  removedIds: string[];
}

export function chunkCoordFromWorldPosition(position: WorldPosition): ChunkCoord {
  return {
    x: worldToChunkCoord(position.x),
    y: 0,
    z: worldToChunkCoord(position.z)
  };
}

export function chunkCoordsAround(
  center: ChunkCoord,
  horizontalRadius: number
): ChunkCoord[] {
  const coords: ChunkCoord[] = [];

  for (
    let z = center.z - horizontalRadius;
    z <= center.z + horizontalRadius;
    z += 1
  ) {
    for (
      let x = center.x - horizontalRadius;
      x <= center.x + horizontalRadius;
      x += 1
    ) {
      coords.push({ x, y: center.y, z });
    }
  }

  return coords;
}

export function syncLoadedChunks(
  store: WorldStore,
  loadedChunks: ReadonlyMap<string, Chunk>,
  center: ChunkCoord,
  horizontalRadius: number
): ChunkSyncResult {
  const nextChunks = new Map<string, Chunk>();
  const addedIds: string[] = [];
  const removedIds: string[] = [];
  const requiredCoords = chunkCoordsAround(center, horizontalRadius);
  const requiredIds = new Set(requiredCoords.map((coord) => chunkId(coord)));

  for (const id of loadedChunks.keys()) {
    if (!requiredIds.has(id)) {
      removedIds.push(id);
    }
  }

  for (const coord of requiredCoords) {
    const id = chunkId(coord);
    const loaded = loadedChunks.get(id);

    if (loaded !== undefined) {
      nextChunks.set(id, loaded);
      continue;
    }

    nextChunks.set(id, store.loadChunk(coord));
    addedIds.push(id);
  }

  return { chunks: nextChunks, addedIds, removedIds };
}
