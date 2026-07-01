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

- [x] World positions map to stable chunk coordinates.
- [x] Negative world positions map to correct negative chunk coordinates.
- [x] Local block coordinates are always within chunk bounds.
- [x] Chunk IDs are stable string keys from chunk coordinates.
- [x] Neighboring chunk IDs can be derived in the four horizontal directions.

## Phase 3: Deterministic Terrain

- [x] The same seed and chunk coordinate generate identical blocks.
- [x] Different seeds generate different terrain for the same chunk coordinate.
- [x] A generated chunk always includes a solid ground layer.
- [ ] A generated chunk does not place blocks outside chunk bounds.
- [ ] Terrain generation finishes within a small performance budget.
- [x] Terrain includes dirt below grass and stone below dirt.
- [x] Terrain can generate visible hills or mountain-like height variation.
- [x] Terrain can expose stone/rock in higher or steeper areas.
- [x] Tree placement is deterministic for the same seed and chunk coordinate.
- [x] Trees include wood trunk blocks and leaf blocks.
- [x] Tree generation does not write outside valid chunk bounds.
- [x] Spawn terrain contains a broad walkable plain with limited height changes.
- [x] Neighboring terrain columns usually differ by no more than one block near
  plains and gentle slopes.
- [x] Mountain and exposed-rock terrain is still generated away from spawn.

## Phase 4: Chunk Storage And Persistence

- [x] A generated chunk can be serialized and deserialized without block changes.
- [x] A modified block remains modified after saving and loading.
- [x] Saving one chunk does not mutate neighboring chunks.
- [x] Missing chunk data falls back to deterministic generation.
- [x] Corrupt save data is rejected with a recoverable error.

## Phase 5: Player Interaction Rules

1. Mining a block changes it to air when the block is breakable.
2. Mining air is a no-op.
3. Placing a block succeeds only when the target cell is empty.
4. Placing a block cannot overlap the player collision volume.
5. Player movement collision prevents walking through solid blocks.
6. [x] Mining resource blocks adds the expected item count to inventory.
7. [x] Placing a block consumes the selected inventory item.
8. [x] The player cannot place a block they do not have.
9. [x] Hotbar selection changes the block used for placement.
10. [x] The player stays at eye height above the ground while walking.
11. [x] Space jumps only when grounded.
12. [x] Gravity pulls the player down while airborne.
13. [x] Walking off a cliff causes falling.
14. [x] Holding Space does not double-jump while airborne.

## Phase 5A: Crafting And Audio

1. [x] Inventory recipes can convert logs to planks.
2. [x] Inventory recipes can create a crafting table from the required resources.
3. [x] Crafting fails without the required resources.
4. [x] Crafting consumes inputs and adds outputs atomically.
5. [x] Audio settings can mute ambient music and interaction sounds.
6. [x] Mining, placing, and crafting dispatch the expected sound event.

## Phase 6: AI Tool Runtime

- [~] Registered tools have names, descriptions, input schemas, and handlers.
- [x] Unknown tool calls are rejected.
- [x] Invalid tool arguments are rejected before handler execution.
- [x] Tool handlers return structured success or failure results.
- [ ] Tool calls are logged with request ID, timestamp, arguments, and result.

## Phase 7: AI Director Contract

- [x] A region enrichment request builds compact context from world state.
- [x] The AI Director can run with a fake LLM provider in tests.
- [x] Valid fake tool calls are applied to the world.
- [x] Invalid fake tool calls are logged and skipped.
- [ ] LLM timeout returns a playable fallback result.
- [ ] Repeated enrichment of the same region is idempotent unless explicitly refreshed.

## Phase 8: World Enrichment Tools

- [x] `tag_region` stores a stable region name and theme.
- [x] `remember_world_fact` persists durable lore.
- [x] `write_lore` creates short inspectable text attached to a region object.
- [ ] `place_structure` validates type, size, palette, and placement budget.
- [ ] `place_structure` applies a structure through deterministic engine code.
- [ ] `create_npc` adds an NPC with bounded dialogue seed and region association.
- [ ] `create_quest` adds a lightweight quest tied to an existing region object.
- [x] `ask_player` creates a pending NPC question with bounded prompt text.
- [x] A player answer is attached to the originating NPC question.
- [x] A player answer is included in the next relevant AI Director context.
- [x] A player answer can influence a later scenario tool call in fake-provider tests.

## Phase 9: Rendering Smoke Tests

1. A generated chunk produces non-empty mesh data.
2. Air blocks do not emit faces.
3. Faces between two solid blocks are culled.
4. Mesh generation is stable for identical chunk input.
5. Renderer displays a nonblank WebGL frame in a smoke test.
6. [x] Mesh generation emits UV coordinates for textured block faces.
7. [x] Grass, dirt, stone, wood, leaves, and planks map to distinct texture regions
   or materials.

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
