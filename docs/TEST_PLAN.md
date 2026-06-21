# AICraft Test Plan

This test plan is ordered for test-driven development. Each item should become a failing test before implementation. The early tests favor pure logic and app boundaries before full rendering, because those failures will be faster and easier to diagnose.

## Phase 1: Project And App Skeleton

1. Electron app boots without crashing.
2. Renderer root mounts a game shell element.
3. Preload exposes only the approved app API surface.
4. Renderer cannot access Node.js globals directly.
5. App config loads defaults when no config file exists.
6. App config can save and reload an LLM provider setting.

## Phase 2: World Coordinates And Chunks

1. World positions map to stable chunk coordinates.
2. Negative world positions map to correct negative chunk coordinates.
3. Local block coordinates are always within chunk bounds.
4. Chunk IDs are stable string keys from chunk coordinates.
5. Neighboring chunk IDs can be derived in the four horizontal directions.

## Phase 3: Deterministic Terrain

1. The same seed and chunk coordinate generate identical blocks.
2. Different seeds generate different terrain for the same chunk coordinate.
3. A generated chunk always includes a solid ground layer.
4. A generated chunk does not place blocks outside chunk bounds.
5. Terrain generation finishes within a small performance budget.

## Phase 4: Chunk Storage And Persistence

1. A generated chunk can be serialized and deserialized without block changes.
2. A modified block remains modified after saving and loading.
3. Saving one chunk does not mutate neighboring chunks.
4. Missing chunk data falls back to deterministic generation.
5. Corrupt save data is rejected with a recoverable error.

## Phase 5: Player Interaction Rules

1. Mining a block changes it to air when the block is breakable.
2. Mining air is a no-op.
3. Placing a block succeeds only when the target cell is empty.
4. Placing a block cannot overlap the player collision volume.
5. Player movement collision prevents walking through solid blocks.

## Phase 6: AI Tool Runtime

1. Registered tools have names, descriptions, input schemas, and handlers.
2. Unknown tool calls are rejected.
3. Invalid tool arguments are rejected before handler execution.
4. Tool handlers return structured success or failure results.
5. Tool calls are logged with request ID, timestamp, arguments, and result.

## Phase 7: AI Director Contract

1. A region enrichment request builds compact context from world state.
2. The AI Director can run with a fake LLM provider in tests.
3. Valid fake tool calls are applied to the world.
4. Invalid fake tool calls are logged and skipped.
5. LLM timeout returns a playable fallback result.
6. Repeated enrichment of the same region is idempotent unless explicitly refreshed.

## Phase 8: World Enrichment Tools

1. `tag_region` stores a stable region name and theme.
2. `remember_world_fact` persists durable lore.
3. `write_lore` creates short inspectable text attached to a region object.
4. `place_structure` validates type, size, palette, and placement budget.
5. `place_structure` applies a structure through deterministic engine code.
6. `create_npc` adds an NPC with bounded dialogue seed and region association.
7. `create_quest` adds a lightweight quest tied to an existing region object.
8. `ask_player` creates a pending NPC question with bounded prompt text.
9. A player answer is attached to the originating NPC question.
10. A player answer is included in the next relevant AI Director context.
11. A player answer can influence a later scenario tool call in fake-provider tests.

## Phase 9: Rendering Smoke Tests

1. A generated chunk produces non-empty mesh data.
2. Air blocks do not emit faces.
3. Faces between two solid blocks are culled.
4. Mesh generation is stable for identical chunk input.
5. Renderer displays a nonblank WebGL frame in a smoke test.

## Phase 10: Debug And Observability

1. Debug panel lists recent AI requests.
2. Debug panel lists tool calls and validation failures.
3. Debug panel can show current region tags and lore.
4. Debug logging can be disabled for normal play.
5. Failed AI enrichment does not block movement or terrain loading.

## First Tests To Build

Start with these because they define the foundation and do not require graphics:

1. `worldToChunkCoord` handles positive, zero, boundary, and negative coordinates.
2. `chunkId` returns stable keys for chunk coordinates.
3. deterministic terrain returns identical chunks for identical seed and coordinates.
4. tool registry rejects unknown tools.
5. tool registry validates arguments before handler execution.
6. fake AI Director applies a valid `tag_region` tool call.
7. fake AI Director skips and logs an invalid tool call.
8. fake NPC question flow records a player answer and passes it into the next AI Director request.
