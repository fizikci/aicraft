import { CHUNK_SIZE } from "./constants";

export interface ChunkCoord {
  x: number;
  y: number;
  z: number;
}

export function worldToChunkCoord(worldCoord: number): number {
  return Math.floor(worldCoord / CHUNK_SIZE);
}

export function localBlockCoord(worldCoord: number): number {
  const blockCoord = Math.floor(worldCoord);
  return ((blockCoord % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
}

export function chunkId(coord: ChunkCoord): string {
  return `${coord.x}:${coord.y}:${coord.z}`;
}

export interface HorizontalNeighborCoords {
  north: ChunkCoord;
  south: ChunkCoord;
  east: ChunkCoord;
  west: ChunkCoord;
}

export function horizontalNeighborCoords(
  coord: ChunkCoord
): HorizontalNeighborCoords {
  return {
    north: { x: coord.x, y: coord.y, z: coord.z - 1 },
    south: { x: coord.x, y: coord.y, z: coord.z + 1 },
    east: { x: coord.x + 1, y: coord.y, z: coord.z },
    west: { x: coord.x - 1, y: coord.y, z: coord.z }
  };
}
