import { CHUNK_SIZE } from "./constants";
import type { BlockId, Chunk } from "./terrain";

export interface BlockPosition {
  x: number;
  y: number;
  z: number;
}

export interface BlockEditResult {
  changed: boolean;
}

export function mineBlock(
  chunk: Chunk,
  position: BlockPosition
): BlockEditResult {
  if (
    !isBlockPositionInChunk(position) ||
    chunk.getBlock(position.x, position.y, position.z) === "air"
  ) {
    return { changed: false };
  }

  chunk.setBlock(position.x, position.y, position.z, "air");
  return { changed: true };
}

export function placeBlock(
  chunk: Chunk,
  position: BlockPosition,
  block: Exclude<BlockId, "air">
): BlockEditResult {
  if (
    !isBlockPositionInChunk(position) ||
    chunk.getBlock(position.x, position.y, position.z) !== "air"
  ) {
    return { changed: false };
  }

  chunk.setBlock(position.x, position.y, position.z, block);
  return { changed: true };
}

export function isBlockPositionInChunk(position: BlockPosition): boolean {
  return (
    Number.isInteger(position.x) &&
    Number.isInteger(position.y) &&
    Number.isInteger(position.z) &&
    position.x >= 0 &&
    position.x < CHUNK_SIZE &&
    position.y >= 0 &&
    position.y < CHUNK_SIZE &&
    position.z >= 0 &&
    position.z < CHUNK_SIZE
  );
}
