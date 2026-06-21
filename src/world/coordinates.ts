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
  return ((worldCoord % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
}

export function chunkId(coord: ChunkCoord): string {
  return `${coord.x}:${coord.y}:${coord.z}`;
}
