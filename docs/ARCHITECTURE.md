# AICraft Architecture

Read this first before coding in AICraft. It explains the important parts of
the codebase, what each component owns, and how the pieces interact.

## Product Shape

AICraft is a small Electron, Vite, and Three.js voxel prototype with an AI
Director layered on top.

The central design rule is:

- The game engine owns blocks, chunks, rendering, editing, persistence, physics
  boundaries, and validation.
- The AI layer owns meaning: region names, lore, NPC questions, world facts, and
  future scenario intent.
- AI output must pass through registered, schema-validated tools. It does not
  generate arbitrary code or raw block-by-block terrain.

This keeps the world playable and testable even when the AI provider is fake,
slow, unavailable, or wrong.

## Main Components

### Renderer And Game Loop

Primary file: `src/renderer/main.ts`

The renderer is the live app wiring layer. It creates the Three.js scene,
camera, lights, chunk meshes, input handlers, HUD, and AI panel.

It is responsible for:

- Creating the `WebGLRenderer`, `Scene`, `PerspectiveCamera`, lights, and terrain
  group.
- Tracking keyboard and mouse input.
- Moving the grounded first-person player with gravity and jump physics.
- Loading and unloading chunks around the player.
- Raycasting from the camera to find the targeted block.
- Mining and placing blocks.
- Rebuilding chunk meshes after edits.
- Triggering AI enrichment when the player enters a new region.
- Rendering AI region metadata, lore, pending questions, and debug entries.

The core loop is `animate()`:

1. Move the player camera from current input.
2. Sync visible chunks around the player.
3. Update the active AI region.
4. Compute the camera look direction.
5. Update the targeted block highlight.
6. Render the Three.js scene.

### World And Voxel Engine

The world layer is intentionally made of small, mostly pure modules. These
modules are easy to test without Three.js or Electron.

Important files:

- `src/world/terrain.ts`: deterministic chunk generation.
- `src/world/worldStore.ts`: chunk load/save boundary.
- `src/world/chunkStreaming.ts`: loaded chunk set around the player.
- `src/world/chunkMesh.ts`: chunk-to-mesh conversion.
- `src/world/blockTargeting.ts`: voxel raycasting.
- `src/world/blockEditing.ts`: mining and placing rules.
- `src/world/coordinates.ts`: world, chunk, and local coordinate helpers.
- `src/world/constants.ts`: shared world constants such as chunk size.

A `Chunk` is the core world data object. It has:

- A chunk coordinate.
- A flat array of block IDs.
- `getBlock(x, y, z)`.
- `setBlock(x, y, z, block)`.

Current block IDs are:

- `air`
- `grass`
- `dirt`
- `stone`
- `wood`
- `leaves`
- `planks`
- `crafting_table`

Terrain generation is deterministic. Given the same seed and chunk coordinate,
`generateChunk()` will produce the same blocks, including hills, exposed stone,
and deterministic trees. This allows missing chunks to be regenerated while
edited chunks can override generated terrain through `WorldStore`.

### Chunk Rendering

The rendering path is:

1. `WorldStore.loadChunk(coord)` returns either a saved chunk or a generated one.
2. `generateChunkMeshData(chunk)` scans all blocks in the chunk.
3. Air blocks emit no geometry.
4. Solid blocks emit only faces exposed to air or chunk boundaries.
5. Mesh generation emits UV coordinates into a procedural texture atlas.
6. `src/renderer/main.ts` turns the mesh data into a Three.js
   `BufferGeometry`.
7. The mesh is placed at `chunk.coord * CHUNK_SIZE`.

The important optimization is face culling in `src/world/chunkMesh.ts`. Faces
between two solid blocks are skipped. This is what makes rendering chunks more
scalable than rendering every block as a full cube.

### Player Camera, Physics, And Input

Primary files:

- `src/renderer/playerCamera.ts`
- `src/renderer/playerPhysics.ts`

The camera/input layer stores:

- Position.
- Yaw.
- Pitch.

The physics layer extends that state with:

- Vertical velocity.
- Grounded/airborne state.

Movement is derived from keyboard state:

- `W`, `A`, `S`, `D` move horizontally.
- `Space` jumps when grounded.
- `R` resets the camera.

Mouse movement applies pointer-lock look controls. Pitch is clamped to avoid
flipping the view. Vertical movement is owned by grounded physics: gravity pulls
the player down, gentle slopes keep the player attached to ground, and walking
off cliffs causes falling.

### Block Targeting And Editing

Block interaction flows through data first, then rendering:

1. The renderer computes a camera look direction.
2. `findTargetedBlock()` checks all loaded chunks.
3. `raycastChunk()` finds the nearest solid block in each chunk.
4. Left click calls `mineBlock()`.
5. Right click computes the adjacent placement position and calls `placeBlock()`.
6. If the chunk changed, `saveAndRebuildChunk()` saves the chunk, reloads it,
   removes the old mesh, and renders a fresh mesh.

The important rule is that edits mutate chunk data, not meshes directly. Meshes
are disposable views of chunk state.

## AI System

Important files:

- `src/ai/gameAiRuntime.ts`: renderer-facing AI runtime.
- `src/ai/aiDirector.ts`: context building and tool execution.
- `src/ai/toolRegistry.ts`: schema validation and dispatch for tool calls.
- `src/world/testWorld.ts`: temporary in-memory AI world state.

The AI system currently uses a fake provider for deterministic development and
tests. The shape is already designed for a real provider later.

### AI Runtime Flow

The AI flow is:

1. The renderer detects that the player entered a new region.
2. `GameAiRuntime.enterRegion(regionId)` starts enrichment.
3. `AiDirector.enrichRegion()` builds compact context from the current world:
   existing world facts, lore entries, and answered NPC questions.
4. The provider returns tool calls.
5. `ToolRegistry.call()` validates each tool call with its Zod schema.
6. Valid tools mutate the AI world state.
7. Tool results are logged.
8. The renderer reads `GameAiRuntime.snapshot()` and updates the AI panel.

### Registered AI Tools

Current tools are registered inside `AiDirector`:

- `tag_region`: assign a stable region name and theme.
- `ask_player`: create a bounded NPC question.
- `remember_world_fact`: store durable lore for future context.
- `write_lore`: create short inspectable lore attached to a region.

These are intentionally high-level. The AI asks for meaningful changes; the
engine decides what is valid and how state changes are applied.

### Runtime Status And Fallback

`GameAiRuntime` tracks a small status machine:

- `idle`
- `loading`
- `ready`
- `fallback`

AI enrichment is wrapped in a timeout. If enrichment fails or times out, the
game remains playable and the debug panel records the failure.

### Demo Provider

`createDemoAiProvider()` in `src/ai/gameAiRuntime.ts` returns deterministic tool
calls. It tags the region, writes lore, and asks the player a question.

If the player answers a question, the next refresh includes that answer in the
AI context and the fake provider changes its output. This proves the intended
feedback loop before a real LLM is added.

## Electron Shell

Important files:

- `src/electron/main.cjs`
- `src/electron/preload.cjs`
- `src/electron/appConfig.cjs`

Electron is currently a thin desktop wrapper.

It is responsible for:

- Creating the browser window.
- Loading Vite during development.
- Loading built renderer files in production.
- Enforcing `contextIsolation: true`.
- Disabling direct Node integration in the renderer.
- Creating the app save directory.
- Loading app configuration defaults.
- Exposing a narrow preload API.

The preload currently exposes:

```js
window.aicraft.version
```

The config layer currently includes defaults for:

- LLM provider kind and model.
- Window size.
- Save directory name.

## Data And Control Flow

At a high level:

```text
Electron shell
  -> loads renderer

Renderer main loop
  -> camera and input
  -> chunk streaming
  -> block targeting and editing
  -> mesh rendering
  -> AI region trigger

World modules
  -> generate/load/save chunks
  -> edit blocks
  -> raycast blocks
  -> convert chunks to mesh data

AI modules
  -> detect entered region
  -> build context
  -> provider returns tool calls
  -> registry validates calls
  -> AI world stores lore/questions/region metadata
  -> renderer displays snapshot
```

## Important Interaction Flows

### Loading Terrain

1. Player position maps to a center chunk with
   `chunkCoordFromWorldPosition()`.
2. `syncLoadedChunks()` computes required chunk coordinates around the player.
3. Existing chunks are reused.
4. Missing chunks are loaded from `WorldStore`.
5. `WorldStore` returns saved edits if present, otherwise deterministic terrain.
6. Newly added chunks are rendered through `renderChunk()`.
7. Removed chunks have their meshes and materials disposed.

### Mining A Block

1. Player left-clicks while pointer lock is active.
2. Renderer uses the current look direction to find the targeted block.
3. `mineBlock(chunk, position)` validates the target.
4. If the block is solid, it becomes `air`.
5. The edited chunk is saved.
6. The old mesh is removed.
7. A new mesh is generated from the edited chunk.

### Placing A Block

1. Player right-clicks while targeting a block.
2. Renderer uses the target normal to find the adjacent cell.
3. World position is mapped back to chunk and local block coordinates.
4. Placement is rejected if the target chunk is not loaded or the Y position is
   outside chunk bounds.
5. `placeBlock()` validates that the cell is empty.
6. The edited chunk is saved and rebuilt.

### Entering An AI Region

1. The current chunk coordinate is converted to a region ID.
2. If the region changed, `GameAiRuntime.enterRegion()` starts enrichment.
3. The AI panel renders immediately in a loading state.
4. The AI Director builds context and calls the provider.
5. Tool calls are validated and applied.
6. The AI panel refreshes with region name, theme, lore, questions, and debug
   entries.

### Answering An NPC Question

1. Player submits an answer in the AI panel.
2. `GameAiRuntime.answerPendingQuestion()` records it in the AI world.
3. The active region is enriched again with `refresh: true`.
4. The next AI context includes the player's answer.
5. The provider can use that answer to shape later lore or region metadata.

## Testing Strategy

Tests are organized around subsystem contracts:

- `tests/world`: terrain, chunk persistence, streaming, targeting, editing, and
  mesh generation.
- `tests/ai`: tool registry, AI Director, and game AI runtime behavior.
- `tests/renderer`: camera movement and input focus rules.
- `tests/electron`: app config and Electron shell boundaries.

This matches the architecture: most important behavior should be testable
without launching Electron or rendering WebGL.

## Where To Start When Coding

Use these entry points depending on the task:

- Renderer/gameplay wiring: `src/renderer/main.ts`
- Movement behavior: `src/renderer/playerCamera.ts`
- Chunk generation: `src/world/terrain.ts`
- Chunk load/save behavior: `src/world/worldStore.ts`
- Streaming radius and loaded chunk rules: `src/world/chunkStreaming.ts`
- Mesh output or block colors: `src/world/chunkMesh.ts`
- Mining and placing rules: `src/world/blockEditing.ts`
- Raycast/target behavior: `src/world/blockTargeting.ts`
- AI provider/runtime behavior: `src/ai/gameAiRuntime.ts`
- AI context and tool registration: `src/ai/aiDirector.ts`
- Tool validation behavior: `src/ai/toolRegistry.ts`
- Electron desktop boundary: `src/electron/main.cjs`
- App config defaults and save paths: `src/electron/appConfig.cjs`

## Current Direction

The development plan says the next major milestone is the first simple
AI-generated scenario.

That work should build on the playable foundation:

1. Use existing textured blocks and deterministic engine code for structures.
2. Validate `place_structure` requests before editing chunks.
3. Store NPCs and quests as visible game state, not just debug-panel text.
4. Keep resource gathering, crafting, and player edits working while AI content
   arrives asynchronously.
5. Keep the fake provider available for tests and local demos.

Do not bypass the tool registry to let a model mutate world state directly.
