import type { BlockPosition } from "./blockEditing";
import { isBlockPositionInChunk } from "./blockEditing";
import { CHUNK_SIZE } from "./constants";
import type { BlockId, Chunk } from "./terrain";

export interface Vector3Like {
  x: number;
  y: number;
  z: number;
}

export interface ChunkRaycastInput {
  origin: Vector3Like;
  direction: Vector3Like;
  maxDistance: number;
}

export interface TargetedBlock {
  position: BlockPosition;
  adjacentPosition: BlockPosition;
  normal: Vector3Like;
  block: Exclude<BlockId, "air">;
  distance: number;
}

interface SlabHit {
  entersAt: number;
  exitsAt: number;
}

export function raycastChunk(
  chunk: Chunk,
  input: ChunkRaycastInput
): TargetedBlock | undefined {
  const direction = normalize(input.direction);

  if (direction === undefined || input.maxDistance <= 0) {
    return undefined;
  }

  const slabHit = intersectChunkBounds(input.origin, direction);

  if (slabHit === undefined || slabHit.entersAt > input.maxDistance) {
    return undefined;
  }

  const startDistance = Math.max(0, slabHit.entersAt);
  const endDistance = Math.min(input.maxDistance, slabHit.exitsAt);
  const start = pointAtDistance(input.origin, direction, startDistance);
  const position = clampPositionToChunk({
    x: Math.floor(start.x),
    y: Math.floor(start.y),
    z: Math.floor(start.z)
  });
  const step = {
    x: Math.sign(direction.x),
    y: Math.sign(direction.y),
    z: Math.sign(direction.z)
  };
  const tDelta = {
    x: axisDelta(direction.x),
    y: axisDelta(direction.y),
    z: axisDelta(direction.z)
  };
  const tMax = {
    x: axisMax(start.x, direction.x, position.x, startDistance),
    y: axisMax(start.y, direction.y, position.y, startDistance),
    z: axisMax(start.z, direction.z, position.z, startDistance)
  };
  let distance = startDistance;
  let normal = { x: 0, y: 0, z: 0 };

  while (distance <= endDistance && isBlockPositionInChunk(position)) {
    const block = chunk.getBlock(position.x, position.y, position.z);

    if (block !== "air") {
      return {
        position: { ...position },
        adjacentPosition: {
          x: position.x + normal.x,
          y: position.y + normal.y,
          z: position.z + normal.z
        },
        normal,
        block,
        distance
      };
    }

    if (tMax.x <= tMax.y && tMax.x <= tMax.z) {
      position.x += step.x;
      distance = tMax.x;
      tMax.x += tDelta.x;
      normal = { x: -step.x, y: 0, z: 0 };
    } else if (tMax.y <= tMax.z) {
      position.y += step.y;
      distance = tMax.y;
      tMax.y += tDelta.y;
      normal = { x: 0, y: -step.y, z: 0 };
    } else {
      position.z += step.z;
      distance = tMax.z;
      tMax.z += tDelta.z;
      normal = { x: 0, y: 0, z: -step.z };
    }
  }

  return undefined;
}

function normalize(vector: Vector3Like): Vector3Like | undefined {
  const length = Math.hypot(vector.x, vector.y, vector.z);

  if (length === 0) {
    return undefined;
  }

  return {
    x: vector.x / length,
    y: vector.y / length,
    z: vector.z / length
  };
}

function intersectChunkBounds(
  origin: Vector3Like,
  direction: Vector3Like
): SlabHit | undefined {
  let entersAt = -Infinity;
  let exitsAt = Infinity;

  for (const axis of ["x", "y", "z"] as const) {
    if (direction[axis] === 0) {
      if (origin[axis] < 0 || origin[axis] > CHUNK_SIZE) {
        return undefined;
      }

      continue;
    }

    const near = (0 - origin[axis]) / direction[axis];
    const far = (CHUNK_SIZE - origin[axis]) / direction[axis];
    entersAt = Math.max(entersAt, Math.min(near, far));
    exitsAt = Math.min(exitsAt, Math.max(near, far));
  }

  if (exitsAt < 0 || entersAt > exitsAt) {
    return undefined;
  }

  return { entersAt, exitsAt };
}

function pointAtDistance(
  origin: Vector3Like,
  direction: Vector3Like,
  distance: number
): Vector3Like {
  return {
    x: origin.x + direction.x * distance,
    y: origin.y + direction.y * distance,
    z: origin.z + direction.z * distance
  };
}

function clampPositionToChunk(position: BlockPosition): BlockPosition {
  return {
    x: Math.min(Math.max(position.x, 0), CHUNK_SIZE - 1),
    y: Math.min(Math.max(position.y, 0), CHUNK_SIZE - 1),
    z: Math.min(Math.max(position.z, 0), CHUNK_SIZE - 1)
  };
}

function axisDelta(direction: number): number {
  return direction === 0 ? Infinity : Math.abs(1 / direction);
}

function axisMax(
  start: number,
  direction: number,
  position: number,
  startDistance: number
): number {
  if (direction === 0) {
    return Infinity;
  }

  const nextBoundary = direction > 0 ? position + 1 : position;
  return startDistance + (nextBoundary - start) / direction;
}
