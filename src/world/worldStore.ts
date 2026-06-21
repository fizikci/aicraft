import { chunkId, type ChunkCoord } from "./coordinates";
import {
  deserializeChunk,
  serializeChunk,
  type SerializedChunk
} from "./chunkPersistence";
import type { Chunk } from "./terrain";
import { generateChunk } from "./terrain";

export interface WorldStoreOptions {
  seed: string;
}

export class WorldStore {
  private readonly savedChunks = new Map<string, SerializedChunk>();
  private readonly seed: string;

  constructor(options: WorldStoreOptions) {
    this.seed = options.seed;
  }

  loadChunk(coord: ChunkCoord): Chunk {
    const saved = this.savedChunks.get(chunkId(coord));

    if (saved !== undefined) {
      return deserializeChunk(saved);
    }

    return generateChunk({ seed: this.seed, coord });
  }

  saveChunk(chunk: Chunk): void {
    this.savedChunks.set(chunkId(chunk.coord), serializeChunk(chunk));
  }
}
