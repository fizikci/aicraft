import type { ChunkCoord } from "./coordinates";
import { CHUNK_SIZE } from "./constants";

export type BlockId =
  | "air"
  | "grass"
  | "dirt"
  | "stone"
  | "wood"
  | "leaves"
  | "planks"
  | "crafting_table";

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
      const exposedStone = shouldExposeStone(input.seed, worldX, worldZ, height);

      for (let y = 0; y < CHUNK_SIZE; y += 1) {
        const worldY = input.coord.y * CHUNK_SIZE + y;
        const block = blockForHeight(worldY, height, exposedStone);
        blocks[blockIndex(x, y, z)] = block;
      }
    }
  }

  const chunk = new GeneratedChunk(input.coord, blocks);
  addTrees(input.seed, chunk);
  return chunk;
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

export function terrainHeight(seed: string, worldX: number, worldZ: number): number {
  const broadHills =
    valueNoise(seed, Math.floor(worldX / 5), Math.floor(worldZ / 5), "broad") % 7;
  const ridges =
    valueNoise(seed, Math.floor((worldX + worldZ) / 4), Math.floor((worldX - worldZ) / 4), "ridge") %
    5;
  const detail = hashToPositiveInt(`${seed}:detail:${worldX}:${worldZ}`) % 3;
  const mountain = valueNoise(seed, Math.floor(worldX / 11), Math.floor(worldZ / 11), "mountain") > 3400000000
    ? 3
    : 0;

  return Math.min(14, 3 + broadHills + Math.floor(ridges / 2) + detail + mountain);
}

function blockForHeight(
  worldY: number,
  height: number,
  exposedStone: boolean
): BlockId {
  if (worldY > height) {
    return "air";
  }

  if (worldY === height) {
    return exposedStone ? "stone" : "grass";
  }

  if (worldY >= height - 2) {
    return "dirt";
  }

  return "stone";
}

function addTrees(seed: string, chunk: Chunk): void {
  if (chunk.coord.y !== 0) {
    return;
  }

  for (let x = 2; x < CHUNK_SIZE - 2; x += 1) {
    for (let z = 2; z < CHUNK_SIZE - 2; z += 1) {
      const worldX = chunk.coord.x * CHUNK_SIZE + x;
      const worldZ = chunk.coord.z * CHUNK_SIZE + z;

      if (!shouldPlaceTree(seed, worldX, worldZ)) {
        continue;
      }

      const groundY = findSurfaceY(chunk, x, z);

      if (groundY === undefined || chunk.getBlock(x, groundY, z) !== "grass") {
        continue;
      }

      placeTree(chunk, x, groundY + 1, z);
    }
  }
}

function shouldPlaceTree(seed: string, worldX: number, worldZ: number): boolean {
  return hashToPositiveInt(`${seed}:tree:${worldX}:${worldZ}`) % 97 === 0;
}

function findSurfaceY(chunk: Chunk, x: number, z: number): number | undefined {
  for (let y = CHUNK_SIZE - 1; y >= 0; y -= 1) {
    if (chunk.getBlock(x, y, z) !== "air") {
      return y;
    }
  }

  return undefined;
}

function placeTree(chunk: Chunk, x: number, baseY: number, z: number): void {
  const trunkHeight = 4;

  if (baseY + trunkHeight + 1 >= CHUNK_SIZE) {
    return;
  }

  for (let y = baseY; y < baseY + trunkHeight; y += 1) {
    chunk.setBlock(x, y, z, "wood");
  }

  const leafCenterY = baseY + trunkHeight;

  for (let leafX = x - 2; leafX <= x + 2; leafX += 1) {
    for (let leafY = leafCenterY - 1; leafY <= leafCenterY + 1; leafY += 1) {
      for (let leafZ = z - 2; leafZ <= z + 2; leafZ += 1) {
        if (!isInChunkBounds(leafX, leafY, leafZ)) {
          continue;
        }

        const distance = Math.abs(leafX - x) + Math.abs(leafY - leafCenterY) + Math.abs(leafZ - z);

        if (distance > 3 || chunk.getBlock(leafX, leafY, leafZ) === "wood") {
          continue;
        }

        chunk.setBlock(leafX, leafY, leafZ, "leaves");
      }
    }
  }
}

function shouldExposeStone(
  seed: string,
  worldX: number,
  worldZ: number,
  height: number
): boolean {
  return height >= 10 && hashToPositiveInt(`${seed}:rock:${worldX}:${worldZ}`) % 4 === 0;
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

function isInChunkBounds(x: number, y: number, z: number): boolean {
  return (
    x >= 0 &&
    x < CHUNK_SIZE &&
    y >= 0 &&
    y < CHUNK_SIZE &&
    z >= 0 &&
    z < CHUNK_SIZE
  );
}

function valueNoise(
  seed: string,
  sampleX: number,
  sampleZ: number,
  salt: string
): number {
  return hashToPositiveInt(`${seed}:${salt}:${sampleX}:${sampleZ}`);
}

function hashToPositiveInt(input: string): number {
  let hash = 2166136261;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}
