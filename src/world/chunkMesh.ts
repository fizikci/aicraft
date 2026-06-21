import { CHUNK_SIZE } from "./constants";
import type { BlockId, Chunk } from "./terrain";

export interface ChunkMeshData {
  positions: number[];
  normals: number[];
  colors: number[];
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

  for (const [cornerX, cornerY, cornerZ] of face.corners) {
    mesh.positions.push(x + cornerX, y + cornerY, z + cornerZ);
    mesh.normals.push(...face.normal);
    mesh.colors.push(...color);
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
  }
}
