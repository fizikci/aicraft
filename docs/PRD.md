# AICraft PRD

## Summary

AICraft is a desktop voxel exploration game built with Electron, WebGL, and Three.js. The game uses deterministic procedural terrain for immediate playability, then uses an LLM-powered AI Director to enrich nearby regions with landmarks, lore, NPCs, quests, and world memory.

The first product goal is not to clone all of Minecraft. The first goal is to prove the core magic: a player explores a block world and encounters places that feel intentionally invented by an AI while the simulation remains fast, local, and reliable.

## Target Player Experience

The player launches a desktop app, enters a voxel world, walks around, mines and places basic blocks, and discovers AI-authored points of interest. When the player approaches an unexplored region, the world appears immediately through procedural generation, while AI enrichment arrives asynchronously and materializes as structures, signs, NPCs, quests, or region tags. NPCs can ask the player questions, and the player's answers can shape future AI-generated scenarios.

The player should feel that the world has a memory and an emerging identity, not that raw terrain is waiting on a chatbot.

## Product Principles

- The game engine owns physics, rendering, terrain, validation, persistence, and block placement.
- The LLM owns meaning, intent, local history, NPC personality, quest hooks, and thematic suggestions.
- LLM output must flow through bounded tools and schemas.
- The game must remain playable when the LLM is slow, unavailable, or returns invalid output.
- Generated content should be inspectable in a developer/debug panel.

## MVP Scope

### Desktop App

- Electron application shell.
- Vite-powered browser development path for fast WebGL iteration.
- Three.js renderer for the game.
- Main process manages LLM providers, save files, and AI tool execution.
- Preload bridge exposes a narrow typed API to the renderer.

### Voxel World

- Chunk-based deterministic terrain generation from a seed.
- Basic first-person movement.
- Basic block mining and placement.
- Local world persistence.
- Simple collision against blocks.

### AI Director

- Triggered by game events, especially approaching unexplored regions.
- Receives compact context about player state, nearby regions, and world memory.
- Receives player answers to NPC questions as meaningful world-generation input.
- Uses a small set of high-level tools.
- Uses fake LLM providers in tests and early development.
- Produces world enrichment asynchronously.
- Records tool calls and outcomes for debugging.

### Initial AI Tools

- `tag_region`: assign theme, mood, name, or danger level to a region.
- `place_structure`: request a known structure type with bounded size and palette.
- `create_npc`: add a character with role, personality, and dialogue seed.
- `create_quest`: add a lightweight quest tied to a region, NPC, or structure.
- `ask_player`: let an NPC ask a bounded question whose answer can influence future generation.
- `write_lore`: create short text for signs, notes, books, or monuments.
- `remember_world_fact`: store durable world lore for future context.

## Non-Goals For MVP

- Multiplayer.
- Full Minecraft crafting progression.
- Infinite AI calls per chunk.
- LLM-generated raw block-by-block terrain.
- Arbitrary code execution by the LLM.
- Mod marketplace.
- Combat depth beyond placeholder behavior.

## Success Criteria

- The app opens to a playable voxel world.
- Terrain generation is deterministic by seed and chunk coordinate.
- The player can move, mine, and place blocks.
- The world remains playable without a configured LLM.
- AI enrichment can be triggered from game context and applied through validated tools.
- NPC questions can collect player answers and feed them back into scenario generation.
- Generated landmarks and lore persist after restarting the app.
- A debug view shows AI requests, tool calls, validation failures, and applied changes.

## Implementation Decisions

- Rendering starts with Three.js.
- Tests use Vitest for core logic and contracts.
- Vite is the fast development surface; Electron is the desktop shell.
- The first playable view starts in the browser/WebGL path, then runs inside Electron once the local system dependencies are available.
- AI development starts with fake providers and bounded tool calls.
- The first real LLM provider is added after the core game loop and debug panel exist.
- Local model support is designed for later, but not required for the first playable version.
- Minecraft-like interaction starts with movement, block targeting, mining, placing, and persistence before crafting or survival systems.
