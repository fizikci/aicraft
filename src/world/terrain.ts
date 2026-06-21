import type { ChunkCoord } from "./coordinates";
import { CHUNK_SIZE } from "./constants";

export type BlockId = "air" | "grass" | "dirt" | "stone";

export interface Chunk {
  coord: ChunkCoord;
  blocks: BlockId[];
  getBlock(x: number, y: number, z: number): BlockId;
  setBlock(x: number, y: number, z: number, block: BlockId): void;
}

export interface GenerateChunkInput {
  seed: string;
  coord: ChunkCoord;
}

export function generateChunk(input: GenerateChunkInput): Chunk {
  const blocks: BlockId[] = Array.from(
    { length: CHUNK_SIZE * CHUNK_SIZE * CHUNK_SIZE },
    () => "air"
  );

  for (let x = 0; x < CHUNK_SIZE; x += 1) {
    for (let z = 0; z < CHUNK_SIZE; z += 1) {
      const worldX = input.coord.x * CHUNK_SIZE + x;
      const worldZ = input.coord.z * CHUNK_SIZE + z;
      const height = terrainHeight(input.seed, worldX, worldZ);

      for (let y = 0; y < CHUNK_SIZE; y += 1) {
        const worldY = input.coord.y * CHUNK_SIZE + y;
        const block = blockForHeight(worldY, height);
        blocks[blockIndex(x, y, z)] = block;
      }
    }
  }

  return new GeneratedChunk(input.coord, blocks);
}

class GeneratedChunk implements Chunk {
  constructor(
    readonly coord: ChunkCoord,
    readonly blocks: BlockId[]
  ) {}

  getBlock(x: number, y: number, z: number): BlockId {
    assertInChunkBounds(x, y, z);
    return this.blocks[blockIndex(x, y, z)] ?? "air";
  }

  setBlock(x: number, y: number, z: number, block: BlockId): void {
    assertInChunkBounds(x, y, z);
    this.blocks[blockIndex(x, y, z)] = block;
  }
}

export function createChunk(coord: ChunkCoord, blocks: BlockId[]): Chunk {
  return new GeneratedChunk(coord, [...blocks]);
}

function terrainHeight(seed: string, worldX: number, worldZ: number): number {
  return 4 + (hashToPositiveInt(`${seed}:${worldX}:${worldZ}`) % 5);
}

function blockForHeight(worldY: number, height: number): BlockId {
  if (worldY > height) {
    return "air";
  }

  if (worldY === height) {
    return "grass";
  }

  if (worldY >= height - 2) {
    return "dirt";
  }

  return "stone";
}

function blockIndex(x: number, y: number, z: number): number {
  return y * CHUNK_SIZE * CHUNK_SIZE + z * CHUNK_SIZE + x;
}

function assertInChunkBounds(x: number, y: number, z: number): void {
  for (const coord of [x, y, z]) {
    if (!Number.isInteger(coord) || coord < 0 || coord >= CHUNK_SIZE) {
      throw new RangeError(`Block coordinate ${coord} is outside chunk bounds`);
    }
  }
}

function hashToPositiveInt(input: string): number {
  let hash = 2166136261;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}
