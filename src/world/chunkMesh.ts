import { CHUNK_SIZE } from "./constants";
import type { BlockId, Chunk } from "./terrain";

export interface ChunkMeshData {
  positions: number[];
  normals: number[];
  colors: number[];
  uvs: number[];
  indices: number[];
  faceCount: number;
}

interface FaceDirection {
  normal: readonly [number, number, number];
  neighborOffset: readonly [number, number, number];
  corners: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number]
  ];
}

const FACE_DIRECTIONS: readonly FaceDirection[] = [
  {
    normal: [1, 0, 0],
    neighborOffset: [1, 0, 0],
    corners: [
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
      [1, 0, 1]
    ]
  },
  {
    normal: [-1, 0, 0],
    neighborOffset: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0]
    ]
  },
  {
    normal: [0, 1, 0],
    neighborOffset: [0, 1, 0],
    corners: [
      [0, 1, 0],
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0]
    ]
  },
  {
    normal: [0, -1, 0],
    neighborOffset: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1]
    ]
  },
  {
    normal: [0, 0, 1],
    neighborOffset: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1]
    ]
  },
  {
    normal: [0, 0, -1],
    neighborOffset: [0, 0, -1],
    corners: [
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
      [1, 0, 0]
    ]
  }
];

export function generateChunkMeshData(chunk: Chunk): ChunkMeshData {
  const mesh: ChunkMeshData = {
    positions: [],
    normals: [],
    colors: [],
    uvs: [],
    indices: [],
    faceCount: 0
  };

  for (let y = 0; y < CHUNK_SIZE; y += 1) {
    for (let z = 0; z < CHUNK_SIZE; z += 1) {
      for (let x = 0; x < CHUNK_SIZE; x += 1) {
        const block = chunk.getBlock(x, y, z);

        if (block === "air") {
          continue;
        }

        for (const face of FACE_DIRECTIONS) {
          const [offsetX, offsetY, offsetZ] = face.neighborOffset;

          if (isSolidNeighbor(chunk, x + offsetX, y + offsetY, z + offsetZ)) {
            continue;
          }

          appendFace(mesh, x, y, z, block, face);
        }
      }
    }
  }

  return mesh;
}

function appendFace(
  mesh: ChunkMeshData,
  x: number,
  y: number,
  z: number,
  block: Exclude<BlockId, "air">,
  face: FaceDirection
): void {
  const vertexStart = mesh.positions.length / 3;
  const color = blockColor(block);
  const uvs = blockFaceUvs(block, face.normal);

  for (let cornerIndex = 0; cornerIndex < face.corners.length; cornerIndex += 1) {
    const [cornerX, cornerY, cornerZ] = face.corners[cornerIndex]!;
    const [u, v] = uvs[cornerIndex]!;
    mesh.positions.push(x + cornerX, y + cornerY, z + cornerZ);
    mesh.normals.push(...face.normal);
    mesh.colors.push(...color);
    mesh.uvs.push(u, v);
  }

  mesh.indices.push(
    vertexStart,
    vertexStart + 1,
    vertexStart + 2,
    vertexStart,
    vertexStart + 2,
    vertexStart + 3
  );
  mesh.faceCount += 1;
}

function isSolidNeighbor(
  chunk: Chunk,
  x: number,
  y: number,
  z: number
): boolean {
  if (!isInChunkBounds(x, y, z)) {
    return false;
  }

  return chunk.getBlock(x, y, z) !== "air";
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

function blockColor(block: Exclude<BlockId, "air">): readonly [number, number, number] {
  switch (block) {
    case "grass":
      return [0.31, 0.6, 0.23];
    case "dirt":
      return [0.48, 0.32, 0.2];
    case "stone":
      return [0.49, 0.52, 0.55];
    case "wood":
      return [0.5, 0.3, 0.14];
    case "leaves":
      return [0.22, 0.45, 0.18];
    case "planks":
      return [0.7, 0.48, 0.25];
    case "crafting_table":
      return [0.62, 0.42, 0.22];
  }
}

export type TextureTileId =
  | "grass_top"
  | "grass_side"
  | "dirt"
  | "stone"
  | "wood_side"
  | "wood_top"
  | "leaves"
  | "planks"
  | "crafting_table";

export const TEXTURE_ATLAS_COLUMNS = 4;
export const TEXTURE_ATLAS_ROWS = 3;

export const TEXTURE_TILES: Record<TextureTileId, { x: number; y: number }> = {
  grass_top: { x: 0, y: 0 },
  grass_side: { x: 1, y: 0 },
  dirt: { x: 2, y: 0 },
  stone: { x: 3, y: 0 },
  wood_side: { x: 0, y: 1 },
  wood_top: { x: 1, y: 1 },
  leaves: { x: 2, y: 1 },
  planks: { x: 3, y: 1 },
  crafting_table: { x: 0, y: 2 }
};

export function blockTextureTile(
  block: Exclude<BlockId, "air">,
  normal: readonly [number, number, number]
): TextureTileId {
  switch (block) {
    case "grass":
      return normal[1] > 0 ? "grass_top" : normal[1] < 0 ? "dirt" : "grass_side";
    case "dirt":
      return "dirt";
    case "stone":
      return "stone";
    case "wood":
      return normal[1] === 0 ? "wood_side" : "wood_top";
    case "leaves":
      return "leaves";
    case "planks":
      return "planks";
    case "crafting_table":
      return "crafting_table";
  }
}

function blockFaceUvs(
  block: Exclude<BlockId, "air">,
  normal: readonly [number, number, number]
): readonly [
  readonly [number, number],
  readonly [number, number],
  readonly [number, number],
  readonly [number, number]
] {
  const tile = TEXTURE_TILES[blockTextureTile(block, normal)];
  const tileWidth = 1 / TEXTURE_ATLAS_COLUMNS;
  const tileHeight = 1 / TEXTURE_ATLAS_ROWS;
  const inset = 0.001;
  const left = tile.x * tileWidth + inset;
  const right = (tile.x + 1) * tileWidth - inset;
  const top = 1 - tile.y * tileHeight - inset;
  const bottom = 1 - (tile.y + 1) * tileHeight + inset;

  return [
    [left, bottom],
    [left, top],
    [right, top],
    [right, bottom]
  ];
}
