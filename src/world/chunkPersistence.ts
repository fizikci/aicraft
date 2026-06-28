import { z } from "zod";

import { CHUNK_SIZE } from "./constants";
import type { BlockId, Chunk } from "./terrain";
import { createChunk } from "./terrain";

const blockIdSchema = z.enum([
  "air",
  "grass",
  "dirt",
  "stone",
  "wood",
  "leaves",
  "planks",
  "crafting_table"
]);

const chunkSaveSchema = z.object({
  version: z.literal(1),
  coord: z.object({
    x: z.number().int(),
    y: z.number().int(),
    z: z.number().int()
  }),
  blocks: z.array(blockIdSchema).length(CHUNK_SIZE * CHUNK_SIZE * CHUNK_SIZE)
});

export type SerializedChunk = z.infer<typeof chunkSaveSchema>;

export function serializeChunk(chunk: Chunk): SerializedChunk {
  return {
    version: 1,
    coord: chunk.coord,
    blocks: [...chunk.blocks]
  };
}

export function deserializeChunk(data: unknown): Chunk {
  const parsed = chunkSaveSchema.safeParse(data);

  if (!parsed.success) {
    throw new Error("Invalid chunk save data");
  }

  return createChunk(parsed.data.coord, parsed.data.blocks as BlockId[]);
}
