export interface ChunkCoord {
  x: number;
  y: number;
  z: number;
}

export function worldToChunkCoord(_worldCoord: number): number {
  throw new Error("worldToChunkCoord is not implemented yet");
}

export function localBlockCoord(_worldCoord: number): number {
  throw new Error("localBlockCoord is not implemented yet");
}

export function chunkId(_coord: ChunkCoord): string {
  throw new Error("chunkId is not implemented yet");
}
