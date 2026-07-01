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

const noiseCache = new Map<string, number>();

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
  const distanceFromSpawn = Math.hypot(worldX, worldZ);
  const plainHeight = 5 + Math.round(smoothValueNoise(seed, worldX, worldZ, 24, "plain") * 1);

  if (distanceFromSpawn <= 24) {
    return plainHeight;
  }

  const plainBlend = smoothStep(24, 46, distanceFromSpawn);
  const hillHeight =
    4 +
    Math.round(smoothValueNoise(seed, worldX, worldZ, 18, "hill") * 4) +
    Math.round(smoothValueNoise(seed, worldX, worldZ, 42, "broad") * 3) +
    Math.round(smoothValueNoise(seed, worldX, worldZ, 14, "ridge") * 2 * plainBlend);

  if (distanceFromSpawn < 52) {
    return clamp(Math.round(plainHeight * (1 - plainBlend) + hillHeight * plainBlend), 3, 14);
  }

  const mountainBlend = smoothStep(52, 86, distanceFromSpawn);
  const mountainNoise = smoothValueNoise(seed, worldX, worldZ, 36, "mountain");
  const mountainHeight =
    mountainBlend * Math.max(0, Math.round((mountainNoise - 0.62) * 20));
  const blendedHeight =
    plainHeight * (1 - plainBlend) + hillHeight * plainBlend + mountainHeight;

  return clamp(Math.round(blendedHeight), 3, 14);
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
  return hashToPositiveInt(`${seed}:tree:${worldX}:${worldZ}`) % 149 === 0;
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
  const distanceFromSpawn = Math.hypot(worldX, worldZ);

  return (
    distanceFromSpawn > 44 &&
    height >= 10 &&
    smoothValueNoise(seed, worldX, worldZ, 10, "rock") > 0.58
  );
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

function smoothValueNoise(
  seed: string,
  worldX: number,
  worldZ: number,
  scale: number,
  salt: string
): number {
  const sampleX = worldX / scale;
  const sampleZ = worldZ / scale;
  const left = Math.floor(sampleX);
  const top = Math.floor(sampleZ);
  const localX = sampleX - left;
  const localZ = sampleZ - top;
  const topLeft = normalizedHash(seed, left, top, salt);
  const topRight = normalizedHash(seed, left + 1, top, salt);
  const bottomLeft = normalizedHash(seed, left, top + 1, salt);
  const bottomRight = normalizedHash(seed, left + 1, top + 1, salt);
  const easedX = smootherStep(localX);
  const easedZ = smootherStep(localZ);

  return lerp(
    lerp(topLeft, topRight, easedX),
    lerp(bottomLeft, bottomRight, easedX),
    easedZ
  );
}

function normalizedHash(
  seed: string,
  sampleX: number,
  sampleZ: number,
  salt: string
): number {
  const key = `${seed}:${salt}:${sampleX}:${sampleZ}`;
  const cached = noiseCache.get(key);

  if (cached !== undefined) {
    return cached;
  }

  const value = hashToPositiveInt(key) / 0xffffffff;
  noiseCache.set(key, value);
  return value;
}

function smoothStep(edge0: number, edge1: number, value: number): number {
  const x = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return x * x * (3 - 2 * x);
}

function smootherStep(value: number): number {
  return value * value * value * (value * (value * 6 - 15) + 10);
}

function lerp(start: number, end: number, amount: number): number {
  return start + (end - start) * amount;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function hashToPositiveInt(input: string): number {
  let hash = 2166136261;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}
