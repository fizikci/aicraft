import type { ChunkCoord } from "./coordinates";

export type BlockId = "air" | "grass" | "dirt" | "stone";

export interface Chunk {
  coord: ChunkCoord;
  blocks: BlockId[];
  getBlock(x: number, y: number, z: number): BlockId;
}

export interface GenerateChunkInput {
  seed: string;
  coord: ChunkCoord;
}

export function generateChunk(_input: GenerateChunkInput): Chunk {
  throw new Error("generateChunk is not implemented yet");
}
