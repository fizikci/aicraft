# AICraft Development Plan

This plan tracks the path to the first playable version. `TEST_PLAN.md` remains the test coverage backlog; this file is the build order.

## Version 0 Goal

A desktop/browser WebGL voxel prototype where the player can move through a
deterministic block world that already feels like a small playable game: varied
terrain, dirt/stone/grass/wood blocks with textures, trees, basic resource
collection, a first crafting-table interaction, ambient music/audio, mining and
placing, AI-authored region content through bounded tools, NPC questions, and
local persistence for player edits and generated world state.

## Current State

- [x] TypeScript and Vitest project scaffold.
- [x] Deterministic chunk terrain.
- [x] Chunk coordinate helpers.
- [x] Chunk serialization and in-memory world store.
- [x] AI tool registry with schema validation.
- [x] AI Director with fake-provider tests.
- [x] AI tools: `tag_region`, `ask_player`, `remember_world_fact`, `write_lore`.
- [x] First WebGL renderer showing one generated chunk.
- [x] Electron shell scaffolded.
- [x] Culled chunk mesh data rendered through Three.js.
- [x] Basic first-person camera controls, later upgraded to grounded physics.
- [x] Block targeting, mining, placing, and edited chunk saving.
- [x] Multi-chunk streaming around the player.
- [x] Electron app baseline with config and preload contracts.
- [x] AI Director visible in the game loop with debug UI.
- [x] First real OpenAI provider implementation behind the AI provider contract.
- [x] Playable world foundation with textured blocks, richer terrain, trees,
  inventory, crafting, and audio controls.
- [x] Grounded movement with Space jump, gravity, cliff falling, and smoother
  walkable terrain.
- [x] Gameplay interaction upgrade with 2x2/3x3 crafting, first tools,
  crafting-table interaction, day/night cycle, and compact in-game inventory
  boxes.

## Milestone 1: Render Real Voxel Meshes

Goal: replace cube-per-block rendering with chunk mesh data that can scale to many chunks.

- [x] Add mesh-generation tests for non-empty chunk mesh output.
- [x] Add mesh-generation tests proving air blocks emit no faces.
- [x] Add mesh-generation tests proving faces between solid blocks are culled.
- [x] Implement chunk-to-mesh data generation.
- [x] Swap renderer from instanced full cubes to generated mesh data.
- [x] Add a simple visual smoke check or manual verification note.

Manual verification note: on 2026-06-20, `npm run typecheck`, `npm test`, and
`npm run build` passed after the renderer was switched to generated culled mesh
data. The production build emitted Vite's Three.js bundle-size warning but
completed successfully.

## Milestone 2: Basic Player Camera

Goal: make the view feel like a game instead of a model viewer.

- [x] Add keyboard state handling for movement.
- [x] Add pointer-lock mouse look.
- [x] Add a no-clip/fly camera for fast iteration.
- [x] Add a crosshair.
- [x] Add reset-position control for development.

Manual verification note: on 2026-06-21, `npm run typecheck`, `npm test`, and
`npm run build` passed after adding first-person camera controls. The production
build emitted Vite's Three.js bundle-size warning but completed successfully.
Running the Electron dev shell still requires installing the Linux Electron
runtime libraries identified separately.

## Milestone 3: Block Targeting And Editing

Goal: make terrain interactive.

- [x] Add raycast-based block targeting.
- [x] Highlight the targeted block.
- [x] Add tests for mining a breakable block.
- [x] Add tests that mining air is a no-op.
- [x] Add tests for placing only into empty cells.
- [x] Implement click-to-mine.
- [x] Implement right-click-to-place.
- [x] Save edited chunks through `WorldStore`.

Manual verification note: on 2026-06-21, `npm run typecheck`, `npm test`, and
`npm run build` passed after adding block targeting and editing. The production
build emitted Vite's Three.js bundle-size warning but completed successfully.

## Milestone 4: Multi-Chunk World

Goal: let the player move beyond the first island chunk.

- [x] Load chunks around the player.
- [x] Unload or hide distant chunks.
- [x] Generate missing chunks deterministically.
- [x] Preserve saved edits while moving between chunks.
- [x] Add simple chunk boundary/debug overlay.
- [x] Add terrain generation performance budget tests.

Manual verification note: on 2026-06-21, `npm run typecheck`, `npm test`, and
`npm run build` passed after adding multi-chunk streaming. The production build
emitted Vite's Three.js bundle-size warning but completed successfully.

## Milestone 5: Electron App Baseline

Goal: make the desktop app path real, not just scaffolded.

- [x] Resolve or document required Linux system libraries for Electron.
- [x] Add app config defaults.
- [x] Add tests for config load/save.
- [x] Add preload API contract tests.
- [x] Confirm renderer cannot access Node globals directly.
- [x] Open the Vite renderer inside Electron locally.
- [x] Package local save directory decisions.

Manual verification note: on 2026-06-21, `npm run typecheck`, `npm test`,
`npm run build`, and a timed `npm run dev` smoke passed after adding the
Electron baseline. The dev script now keeps Vite on port 5173 and unsets
`ELECTRON_RUN_AS_NODE` for Electron. The production build emitted Vite's
Three.js bundle-size warning but completed successfully.

## Milestone 6: AI Director In The Game Loop

Goal: connect the tested AI tools to visible world events.

- [x] Add a debug panel for AI requests and tool calls.
- [x] Trigger region enrichment when entering a new region.
- [x] Display region name/theme from `tag_region`.
- [x] Display `write_lore` entries as inspectable signs or notes.
- [x] Surface `ask_player` questions in the UI.
- [x] Let the player answer an NPC question.
- [x] Feed the answer into the next enrichment request.
- [x] Add timeout fallback tests for AI enrichment.
- [x] Add idempotency tests for repeated region enrichment.

Manual verification note: on 2026-06-21, `npm run typecheck`, `npm test`,
`npm run build`, and a timed `npm run dev` smoke passed after wiring the AI
Director into the renderer. The production build emitted Vite's Three.js
bundle-size warning but completed successfully.

## Milestone 7: First Real LLM Provider

Goal: replace fake providers with one real provider while keeping deterministic tests.

- [x] Define provider interface for tool-capable LLM calls.
- [x] Add app config for provider/API key/model.
- [x] Add one real provider implementation.
- [x] Keep fake provider as the default for tests/dev demos.
- [x] Add validation/logging for malformed model tool calls.
- [x] Add a manual "generate this region" debug button.

Manual verification note: on 2026-06-28, `npm run typecheck`, `npm test`, and
`npm run build` passed after adding the OpenAI Responses API provider module,
malformed tool-call logging, provider/API-key/model config fields, and the
manual region generation button. The production build emitted Vite's Three.js
bundle-size warning but completed successfully. The OpenAI provider is available
behind the existing `AiProvider` contract; the deterministic fake provider
remains the default runtime provider for local demos and tests.

## Milestone 8: Playable World Foundation

Goal: make the sandbox feel like a small game before adding AI-authored
mini-adventures. The player should be able to explore terrain with visible
materials, find trees, gather wood/stone/dirt, and have at least one simple
crafting-table interaction.

- [x] Add textured materials for grass, dirt, stone/rock, wood logs, leaves, and
  planks.
- [x] Update chunk mesh generation/rendering to use texture coordinates or a
  block material atlas instead of vertex colors only.
- [x] Expand terrain generation beyond flat rolling height noise: visible hills,
  occasional mountain/rock outcrops, dirt under grass, and stone exposed in
  higher or steeper areas.
- [x] Add deterministic tree generation with wood trunks and leaf blocks.
- [x] Add tests proving tree generation is deterministic and does not overwrite
  invalid chunk positions.
- [x] Add a basic hotbar/inventory model for mined block counts.
- [x] Let mining grass/dirt/stone/wood add resources to the inventory.
- [x] Let the player select placeable blocks from inventory instead of always
  placing grass.
- [x] Add a crafting table block and a minimal crafting interaction.
- [x] Add one recipe using gathered wood, such as logs to planks or planks to a
  crafting table.
- [x] Add simple ambient music or looping background audio with a mute setting.
- [x] Add basic interaction sounds for mining, placing, and crafting.
- [x] Add an in-game pause/settings panel for audio volume and debug visibility.
- [x] Add a manual visual/playtest checklist for exploring, mining wood/stone,
  crafting, placing, and hearing audio.

Manual verification note: on 2026-06-28, `npm run typecheck`, `npm test`, and
`npm run build` passed after adding procedural block textures, UV mesh data,
richer deterministic terrain, trees, inventory/hotbar rules, basic crafting,
audio controls, pause/debug settings, and the manual playtest checklist. The
production build emitted Vite's Three.js bundle-size warning but completed
successfully.

## Milestone 9: Grounded Movement And Smooth Terrain

Goal: make exploration walkable before adding AI-authored structures. The player
should stay on the ground, jump with Space, fall from cliffs, and move across
terrain that has broad plains, gentle slopes, sparse trees, and rock/mountain
areas instead of noisy jagged columns.

- [x] Replace no-clip vertical movement with gravity-driven grounded movement.
- [x] Make Space jump only when the player is grounded.
- [x] Make the player fall when walking off a cliff or mined ledge.
- [x] Keep the camera at a stable eye height above the terrain surface.
- [x] Add tests for ground snapping, jumping, falling, and no double-jump.
- [x] Smooth terrain height generation so nearby columns usually change
  gradually.
- [x] Bias the spawn area toward a broad, walkable plain with slight slope.
- [x] Keep sparse trees around plains without blocking every path.
- [x] Push taller exposed rock and mountain terrain farther from the initial
  spawn area.
- [x] Add a manual playtest checklist item for walking, jumping, and falling.

Manual verification note: on 2026-06-28, `npm run typecheck`, `npm test`, and
`npm run build` passed after replacing vertical no-clip movement with grounded
physics, Space jumping, gravity, cliff falling, and smoother terrain generation.
The production build emitted Vite's Three.js bundle-size warning but completed
successfully.

## Milestone 10: Gameplay Interaction Upgrade

Goal: make the existing survival loop feel more like a familiar voxel game
before adding generated scenarios. The player should be able to open compact
in-game inventory and crafting UIs, craft basic tools through 2x2 and 3x3
recipes, use a crafting table through world interaction, and experience a
visible day/night rhythm.

- [x] Make `E` toggle a 2x2 player crafting dialog similar to Minecraft.
- [x] Keep movement and pointer-lock input paused or safely gated while the
  crafting dialog is open.
- [x] Add recipe validation and inventory transfer rules for 2x2 crafting.
- [x] Make right-clicking a `crafting_table` block open a 3x3 crafting-table UI
  instead of placing a block against it.
- [x] Add 3x3 crafting-table recipes for axe, pickaxe, and sword.
- [x] Add item definitions for axe, pickaxe, and sword inventory entries.
- [x] Define what each first tool does in this milestone: axe improves wood and
  leaf gathering, pickaxe improves stone gathering, and sword is the first held
  combat item for future encounters.
- [x] Move the sun over time with a 20 minute day and 20 minute night cycle.
- [x] Update sky, ambient light, and directional light so the day/night cycle is
  visible without making gameplay unreadable.
- [x] Replace the HTML inventory/hotbar display with Minecraft-style small
  in-game boxes rendered as part of the game HUD.
- [x] Keep the inventory and crafting UI readable across desktop browser and
  Electron window sizes.
- [x] Add focused tests for crafting recipe matching, inventory consumption, and
  crafting-table interaction routing.
- [x] Add a manual playtest checklist item for opening inventory with `E`,
  crafting tools, using a crafting table, and watching a full day/night cycle.

Manual verification note: on 2026-07-01, `npm run typecheck`, `npm test`, and
`npm run build` passed after adding 2x2 inventory crafting on `E`, 3x3
crafting-table interaction, shaped recipes for sticks, axe, pickaxe, and sword,
the 20 minute day / 20 minute night cycle, and compact in-game inventory boxes.
The production build emitted Vite's Three.js bundle-size warning but completed
successfully.

## Milestone 11: Simple Generated Scenario

Goal: produce the first AI-authored mini-adventure.

- [ ] Implement `place_structure` validation.
- [ ] Implement one deterministic structure type.
- [ ] Implement `create_npc` as stored visible game state.
- [ ] Implement `create_quest` as a lightweight objective.
- [ ] Generate a landmark with lore, NPC question, and follow-up region tag.
- [ ] Persist generated scenario state.

## Milestone 12: First Playable Version

Goal: a tiny but complete loop.

- [ ] Start the app.
- [ ] Move through several chunks.
- [ ] Explore hills, exposed stone, dirt, grass, and trees.
- [ ] Walk on the ground, jump with Space, and fall from cliffs.
- [ ] Mine and place textured blocks.
- [ ] Gather wood and stone resources.
- [ ] Craft at least one item or block with a crafting table interaction.
- [ ] Hear ambient music and interaction sounds, with a working mute/volume
  control.
- [ ] Encounter an AI-named region.
- [ ] Read generated lore.
- [ ] Answer an NPC question.
- [ ] See future generated content reflect that answer.
- [ ] Quit and restart with terrain edits and generated content preserved.

## Immediate Next Step

Start Milestone 11:

- [ ] Implement `place_structure` validation.
- [ ] Implement one deterministic structure type.
