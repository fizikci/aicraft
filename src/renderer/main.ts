import * as THREE from "three";

import { createDemoAiProvider, GameAiRuntime } from "../ai/gameAiRuntime";
import {
  createAudioSettings,
  dispatchAudioEvent,
  setAudioMuted,
  setAudioVolume,
  type AudioEvent,
  type AudioSettings
} from "../game/audio";
import { rightClickInteractionForBlock } from "../game/blockInteraction";
import {
  craftGrid,
  findMatchingRecipe,
  type CraftingGridSize,
  type CraftingSlot
} from "../game/crafting";
import { dayNightStateAt } from "../game/dayNight";
import {
  addInventoryItem,
  consumeSelectedBlock,
  CRAFTING_ITEMS,
  createInventory,
  itemCount,
  minedBlockToInventoryItem,
  PLACEABLE_BLOCKS,
  selectBlock,
  TOOL_ITEMS,
  type InventoryItemId,
  type PlaceableBlockId
} from "../game/inventory";
import { miningDropCount, toolDefinitionForItem } from "../game/tools";
import { shouldHandleGameKeyboardInput } from "./inputFocus";
import { applyMouseLook, type MovementInput } from "./playerCamera";
import {
  createDefaultPlayerPhysics,
  movePlayerWithPhysics,
  type GroundedMovementInput
} from "./playerPhysics";
import type { BlockPosition } from "../world/blockEditing";
import { mineBlock, placeBlock } from "../world/blockEditing";
import { raycastChunk, type TargetedBlock } from "../world/blockTargeting";
import {
  chunkCoordFromWorldPosition,
  syncLoadedChunks
} from "../world/chunkStreaming";
import { CHUNK_SIZE } from "../world/constants";
import {
  chunkId,
  localBlockCoord,
  worldToChunkCoord
} from "../world/coordinates";
import { generateChunkMeshData } from "../world/chunkMesh";
import type { BlockId, Chunk } from "../world/terrain";
import { createTestWorld, type ScenarioEntity } from "../world/testWorld";
import { WorldStore } from "../world/worldStore";
import terrainTextureUrl from "./assets/terrain.png";
import "./style.css";

const gameCanvas = requireElement(
  document.querySelector<HTMLCanvasElement>("#game"),
  "#game"
);
const aiRegionName = requireElement(
  document.querySelector<HTMLElement>("#ai-region-name"),
  "#ai-region-name"
);
const aiRegionTheme = requireElement(
  document.querySelector<HTMLElement>("#ai-region-theme"),
  "#ai-region-theme"
);
const aiLoreList = requireElement(
  document.querySelector<HTMLUListElement>("#ai-lore-list"),
  "#ai-lore-list"
);
const aiScenarioList = requireElement(
  document.querySelector<HTMLUListElement>("#ai-scenario-list"),
  "#ai-scenario-list"
);
const aiQuestionForm = requireElement(
  document.querySelector<HTMLFormElement>("#ai-question-form"),
  "#ai-question-form"
);
const aiQuestionPrompt = requireElement(
  document.querySelector<HTMLLabelElement>("#ai-question-prompt"),
  "#ai-question-prompt"
);
const aiAnswerInput = requireElement(
  document.querySelector<HTMLInputElement>("#ai-answer"),
  "#ai-answer"
);
const aiDebugList = requireElement(
  document.querySelector<HTMLOListElement>("#ai-debug-list"),
  "#ai-debug-list"
);
const aiGenerateRegion = requireElement(
  document.querySelector<HTMLButtonElement>("#ai-generate-region"),
  "#ai-generate-region"
);
const movementDebug = requireElement(
  document.querySelector<HTMLElement>("#movement-debug"),
  "#movement-debug"
);
const keyboardDebug = requireElement(
  document.querySelector<HTMLElement>("#keyboard-debug"),
  "#keyboard-debug"
);
const hotbar = requireElement(
  document.querySelector<HTMLDivElement>("#hotbar"),
  "#hotbar"
);
const inventoryItems = requireElement(
  document.querySelector<HTMLDivElement>("#inventory-items"),
  "#inventory-items"
);
const audioMuted = requireElement(
  document.querySelector<HTMLInputElement>("#audio-muted"),
  "#audio-muted"
);
const audioVolume = requireElement(
  document.querySelector<HTMLInputElement>("#audio-volume"),
  "#audio-volume"
);
const debugVisible = requireElement(
  document.querySelector<HTMLInputElement>("#debug-visible"),
  "#debug-visible"
);
const pauseGame = requireElement(
  document.querySelector<HTMLInputElement>("#pause-game"),
  "#pause-game"
);
const aiPanel = requireElement(
  document.querySelector<HTMLElement>("#ai-panel"),
  "#ai-panel"
);
const craftingDialog = requireElement(
  document.querySelector<HTMLElement>("#crafting-dialog"),
  "#crafting-dialog"
);
const craftingTitle = requireElement(
  document.querySelector<HTMLElement>("#crafting-title"),
  "#crafting-title"
);
const craftingClose = requireElement(
  document.querySelector<HTMLButtonElement>("#crafting-close"),
  "#crafting-close"
);
const craftingGrid = requireElement(
  document.querySelector<HTMLDivElement>("#crafting-grid"),
  "#crafting-grid"
);
const craftingOutput = requireElement(
  document.querySelector<HTMLButtonElement>("#crafting-output"),
  "#crafting-output"
);
const craftingHint = requireElement(
  document.querySelector<HTMLDivElement>("#crafting-hint"),
  "#crafting-hint"
);
const renderer = new THREE.WebGLRenderer({ antialias: true, canvas: gameCanvas });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x87b5d7);
const blockTextureAtlas = createTerrainTexture();
const terrainMaterial = new THREE.MeshLambertMaterial({
  map: blockTextureAtlas,
  vertexColors: true
});

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x87b5d7, 30, 90);

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
let playerCamera = createDefaultPlayerPhysics();

const sun = new THREE.DirectionalLight(0xfff4d0, 2.5);
sun.position.set(16, 32, 20);
scene.add(sun);
const ambientLight = new THREE.AmbientLight(0xb8d4ff, 1.5);
scene.add(ambientLight);

const terrain = new THREE.Group();
scene.add(terrain);

const VIEW_DISTANCE_CHUNKS = 1;
const worldStore = new WorldStore({ seed: "first-playable-view" });
const aiWorld = createTestWorld();
const aiRuntime = new GameAiRuntime({
  provider: createDemoAiProvider(),
  world: aiWorld
});
let loadedChunks = new Map<string, Chunk>();
const renderedChunks = new Map<string, RenderedChunk>();
let targetedBlock: RenderTarget | undefined;
let activeRegionId: string | undefined;
let isPaused = false;
let inventory = createInventory({
  dirt: 8,
  grass: 4,
  stone: 0,
  wood: 0,
  leaves: 0,
  planks: 0,
  crafting_table: 0
});
let audioSettings = createAudioSettings();
let audioEngine: BrowserAudioEngine | undefined;
let elapsedWorldSeconds = 150;
let craftingMode: CraftingGridSize | undefined;
let craftingSlots: CraftingSlot[] = [];

interface RenderedChunk {
  chunk: Chunk;
  mesh: THREE.Mesh;
  boundary: THREE.LineSegments;
}

interface RenderTarget {
  chunkKey: string;
  chunk: Chunk;
  origin: THREE.Vector3;
  localTarget: TargetedBlock;
}

const highlight = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02)),
  new THREE.LineBasicMaterial({ color: 0xf6f0a8 })
);
highlight.visible = false;
scene.add(highlight);

syncVisibleChunks();

type MovementAction = "forward" | "backward" | "left" | "right" | "jump";

const pressedKeys = new Set<MovementAction>();
const handledKeyboardEvents = new WeakSet<KeyboardEvent>();
let lastFrameTime = performance.now();
renderInventoryPanel();
renderCraftingDialog();

gameCanvas.addEventListener("pointerdown", (event) => {
  gameCanvas.focus();
  updateAmbientAudio();

  if (!isPointerLocked()) {
    void requestGamePointerLock();
    return;
  }

  if (event.button === 0) {
    event.preventDefault();
    mineTargetedBlock();
  } else if (event.button === 2) {
    event.preventDefault();
    interactWithTarget();
  }
});

gameCanvas.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

aiQuestionForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const answer = aiAnswerInput.value.trim();

  if (answer.length === 0 || activeRegionId === undefined) {
    return;
  }

  if (aiRuntime.answerPendingQuestion(answer)) {
    aiAnswerInput.value = "";
    renderAiPanel();
    void aiRuntime
      .enterRegion(activeRegionId, { refresh: true })
      .then(() => {
        materializeScenarioEntities(aiRuntime.snapshot().scenarioEntities);
        renderAiPanel();
      });
  }
});

aiGenerateRegion.addEventListener("click", () => {
  const regionId =
    activeRegionId ?? regionIdFromChunk(chunkCoordFromWorldPosition(playerCamera.position));
  activeRegionId = regionId;
  aiGenerateRegion.disabled = true;
  aiGenerateRegion.textContent = "Generating...";
  renderAiPanel();
  void aiRuntime
    .enterRegion(regionId, { refresh: true })
    .then(() => {
      materializeScenarioEntities(aiRuntime.snapshot().scenarioEntities);
      renderAiPanel();
    })
    .finally(() => {
      aiGenerateRegion.disabled = false;
      aiGenerateRegion.textContent = "Generate This Region";
    });
});

craftingClose.addEventListener("click", () => {
  closeCraftingDialog();
});

craftingOutput.addEventListener("click", () => {
  craftCurrentGrid();
});

audioMuted.addEventListener("change", () => {
  audioSettings = setAudioMuted(audioSettings, audioMuted.checked);
  updateAmbientAudio();
});

audioVolume.addEventListener("input", () => {
  audioSettings = setAudioVolume(audioSettings, Number(audioVolume.value));
  updateAmbientAudio();
});

debugVisible.addEventListener("change", () => {
  aiPanel.hidden = !debugVisible.checked;
});

pauseGame.addEventListener("change", () => {
  isPaused = pauseGame.checked;
  pressedKeys.clear();
});

document.addEventListener("pointerlockchange", () => {
  gameCanvas.classList.toggle("is-pointer-locked", isPointerLocked());
});

document.addEventListener("mousemove", (event) => {
  if (!isPointerLocked()) {
    return;
  }

  const nextLook = applyMouseLook(playerCamera, {
    movementX: event.movementX,
    movementY: event.movementY
  });
  playerCamera = {
    ...playerCamera,
    yaw: nextLook.yaw,
    pitch: nextLook.pitch
  };
});

window.addEventListener("keydown", handleKeyDown, true);
document.addEventListener("keydown", handleKeyDown, true);

window.addEventListener("keyup", handleKeyUp, true);
document.addEventListener("keyup", handleKeyUp, true);

function handleKeyDown(event: KeyboardEvent): void {
  if (handledKeyboardEvents.has(event)) {
    return;
  }

  handledKeyboardEvents.add(event);
  renderKeyboardDebug(event);

  if (!shouldHandleKeyboardEvent(event)) {
    return;
  }

  if (!event.repeat && event.code === "KeyE") {
    event.preventDefault();
    toggleCraftingDialog(2);
    return;
  }

  if (!event.repeat && event.code === "Escape" && craftingMode !== undefined) {
    event.preventDefault();
    closeCraftingDialog();
    return;
  }

  if (craftingMode !== undefined) {
    return;
  }

  const movementAction = movementActionFromKeyboardEvent(event);

  if (movementAction !== undefined) {
    event.preventDefault();
    pressedKeys.add(movementAction);
    return;
  }

  if (event.repeat) {
    return;
  }

  if (event.code === "KeyR") {
    playerCamera = createDefaultPlayerPhysics();
    return;
  }

  const selectedBlock = blockFromHotbarKey(event.code);
  if (selectedBlock !== undefined) {
    event.preventDefault();
    inventory = selectBlock(inventory, selectedBlock);
    renderInventoryPanel();
    return;
  }

}

function handleKeyUp(event: KeyboardEvent): void {
  if (handledKeyboardEvents.has(event)) {
    return;
  }

  handledKeyboardEvents.add(event);
  renderKeyboardDebug(event);

  if (!shouldHandleKeyboardEvent(event) || craftingMode !== undefined) {
    pressedKeys.clear();
    return;
  }

  const movementAction = movementActionFromKeyboardEvent(event);

  if (movementAction !== undefined) {
    event.preventDefault();
    pressedKeys.delete(movementAction);
  }
}

function shouldHandleKeyboardEvent(event: KeyboardEvent): boolean {
  return isPointerLocked() || shouldHandleGameKeyboardInput(event.target);
}

window.addEventListener("resize", resize);
resize();
animate();

function renderChunk(meshChunk: Chunk): void {
  const meshData = generateChunkMeshData(meshChunk);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(meshData.positions, 3)
  );
  geometry.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(meshData.normals, 3)
  );
  geometry.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(meshData.colors, 3)
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(meshData.uvs, 2));
  geometry.setIndex(meshData.indices);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, terrainMaterial);
  const origin = chunkWorldOrigin(meshChunk.coord);
  mesh.position.copy(origin);
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const boundary = createChunkBoundary(origin);
  terrain.add(mesh);
  terrain.add(boundary);
  renderedChunks.set(chunkId(meshChunk.coord), {
    chunk: meshChunk,
    mesh,
    boundary
  });
}

function resize(): void {
  const width = gameCanvas.clientWidth;
  const height = gameCanvas.clientHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function animate(): void {
  requestAnimationFrame(animate);
  const frameTime = performance.now();
  const deltaSeconds = Math.min((frameTime - lastFrameTime) / 1000, 0.1);
  lastFrameTime = frameTime;

  if (!isPaused) {
    elapsedWorldSeconds += deltaSeconds;
  }

  updateDayNight();
  syncVisibleChunks();

  if (!isPaused && craftingMode === undefined) {
    playerCamera = movePlayerWithPhysics(
      playerCamera,
      groundedMovementInputFromKeys(pressedKeys),
      deltaSeconds,
      groundHeightAt
    );
  }

  syncVisibleChunks();
  updateAiRegion();

  const lookDirection = new THREE.Vector3(
    Math.sin(playerCamera.yaw) * Math.cos(playerCamera.pitch),
    Math.sin(playerCamera.pitch),
    -Math.cos(playerCamera.yaw) * Math.cos(playerCamera.pitch)
  );

  camera.position.set(
    playerCamera.position.x,
    playerCamera.position.y,
    playerCamera.position.z
  );
  camera.lookAt(camera.position.clone().add(lookDirection));
  updateTargetedBlock(lookDirection);
  renderMovementDebug();
  renderer.render(scene, camera);
}

function movementInputFromKeys(keys: ReadonlySet<MovementAction>): MovementInput {
  return {
    forward: keys.has("forward"),
    backward: keys.has("backward"),
    left: keys.has("left"),
    right: keys.has("right"),
    up: false,
    down: false
  };
}

function groundedMovementInputFromKeys(
  keys: ReadonlySet<MovementAction>
): GroundedMovementInput {
  return {
    ...movementInputFromKeys(keys),
    jump: keys.has("jump")
  };
}

function movementActionFromKeyboardEvent(
  event: KeyboardEvent
): MovementAction | undefined {
  switch (event.code) {
    case "KeyW":
    case "ArrowUp":
      return "forward";
    case "KeyS":
    case "ArrowDown":
      return "backward";
    case "KeyA":
    case "ArrowLeft":
      return "left";
    case "KeyD":
    case "ArrowRight":
      return "right";
    case "Space":
      return "jump";
  }

  switch (event.key.toLowerCase()) {
    case "w":
      return "forward";
    case "s":
      return "backward";
    case "a":
      return "left";
    case "d":
      return "right";
    case " ":
    case "spacebar":
      return "jump";
  }

  return undefined;
}

function isPointerLocked(): boolean {
  return document.pointerLockElement === gameCanvas;
}

async function requestGamePointerLock(): Promise<void> {
  const requestPointerLock = gameCanvas.requestPointerLock as (
    options?: { unadjustedMovement?: boolean }
  ) => Promise<void> | void;

  try {
    await requestPointerLock.call(gameCanvas, { unadjustedMovement: true });
  } catch {
    await requestPointerLock.call(gameCanvas);
  }
}

function updateTargetedBlock(lookDirection: THREE.Vector3): void {
  targetedBlock = findTargetedBlock(lookDirection);

  if (targetedBlock === undefined) {
    highlight.visible = false;
    return;
  }

  highlight.position.set(
    targetedBlock.origin.x + targetedBlock.localTarget.position.x + 0.5,
    targetedBlock.origin.y + targetedBlock.localTarget.position.y + 0.5,
    targetedBlock.origin.z + targetedBlock.localTarget.position.z + 0.5
  );
  highlight.visible = true;
}

function mineTargetedBlock(): void {
  if (targetedBlock === undefined) {
    return;
  }

  const minedBlock = targetedBlock.chunk.getBlock(
    targetedBlock.localTarget.position.x,
    targetedBlock.localTarget.position.y,
    targetedBlock.localTarget.position.z
  );
  const result = mineBlock(targetedBlock.chunk, targetedBlock.localTarget.position);

  if (result.changed) {
    const item = minedBlockToInventoryItem(minedBlock);

    if (item !== undefined) {
      inventory = addInventoryItem(
        inventory,
        item,
        miningDropCount(inventory, minedBlock)
      );
      renderInventoryPanel();
    }

    playAudio("mine");
    saveAndRebuildChunk(targetedBlock.chunkKey, targetedBlock.chunk);
  }
}

function placeBlockNextToTarget(): void {
  if (targetedBlock === undefined) {
    return;
  }

  const placement = adjacentPlacementTarget(targetedBlock);

  if (placement === undefined) {
    return;
  }

  const consumeResult = consumeSelectedBlock(inventory);

  if (!consumeResult.changed) {
    return;
  }

  const result = placeBlock(
    placement.chunk,
    placement.position,
    inventory.selectedBlock
  );

  if (result.changed) {
    inventory = consumeResult.inventory;
    renderInventoryPanel();
    playAudio("place");
    saveAndRebuildChunk(placement.chunkKey, placement.chunk);
  }
}

function interactWithTarget(): void {
  if (targetedBlock === undefined) {
    return;
  }

  const block = targetedBlock.chunk.getBlock(
    targetedBlock.localTarget.position.x,
    targetedBlock.localTarget.position.y,
    targetedBlock.localTarget.position.z
  );

  if (rightClickInteractionForBlock(block) === "open_crafting_table") {
    openCraftingDialog(3);
    return;
  }

  placeBlockNextToTarget();
}

function saveAndRebuildChunk(targetChunkKey: string, editedChunk: Chunk): void {
  worldStore.saveChunk(editedChunk);
  const restoredChunk = worldStore.loadChunk(editedChunk.coord);
  loadedChunks.set(targetChunkKey, restoredChunk);
  removeRenderedChunk(targetChunkKey);
  renderChunk(restoredChunk);
}

function materializeScenarioEntities(entities: ScenarioEntity[]): void {
  const editedChunks = new Map<string, Chunk>();
  const entitiesById = new Map(
    entities.map((entity) => [entity.entityId, entity])
  );

  for (const entity of entities) {
    if (entity.entityType === "structure") {
      materializeHouse(entity, editedChunks);
    }
  }

  for (const entity of entities) {
    if (entity.entityType !== "structure") {
      materializeScenarioMarker(entity, entitiesById, editedChunks);
    }
  }

  commitScenarioEdits(editedChunks);
}

function materializeHouse(
  entity: ScenarioEntity,
  editedChunks: Map<string, Chunk>
): void {
  const position = scenarioEntityWorldPosition(entity);

  if (position === undefined) {
    return;
  }

  const base = {
    x: Math.round(position.x),
    y: Math.max(1, Math.round(position.y)),
    z: Math.round(position.z)
  };

  for (let dx = -2; dx <= 2; dx += 1) {
    for (let dz = -2; dz <= 2; dz += 1) {
      setScenarioBlock(editedChunks, base.x + dx, base.y, base.z + dz, "planks");

      for (let dy = 1; dy <= 3; dy += 1) {
        const isWall = Math.abs(dx) === 2 || Math.abs(dz) === 2;
        const isDoor = dz === -2 && dx === 0 && dy <= 2;
        setScenarioBlock(
          editedChunks,
          base.x + dx,
          base.y + dy,
          base.z + dz,
          isWall && !isDoor ? "planks" : "air"
        );
      }

      setScenarioBlock(
        editedChunks,
        base.x + dx,
        base.y + 4,
        base.z + dz,
        "planks"
      );
    }
  }
}

function materializeScenarioMarker(
  entity: ScenarioEntity,
  entitiesById: ReadonlyMap<string, ScenarioEntity>,
  editedChunks: Map<string, Chunk>
): void {
  const position = scenarioEntityWorldPosition(entity, entitiesById);

  if (position === undefined) {
    return;
  }

  const x = Math.round(position.x);
  const z = Math.round(position.z);
  const y = Math.max(1, Math.round(position.y));

  if (entity.entityType === "container") {
    setScenarioBlock(editedChunks, x, y + 1, z, "crafting_table");
    return;
  }

  if (entity.entityType === "item") {
    setScenarioBlock(editedChunks, x, y + 2, z, "leaves");
    return;
  }

  if (entity.entityType === "npc") {
    setScenarioBlock(editedChunks, x, y, z, "wood");
    setScenarioBlock(editedChunks, x, y + 1, z, "planks");
    setScenarioBlock(editedChunks, x, y + 2, z, "leaves");
  }
}

function scenarioEntityWorldPosition(
  entity: ScenarioEntity,
  entitiesById: ReadonlyMap<string, ScenarioEntity> = new Map()
): { x: number; y: number; z: number } | undefined {
  if (entity.position !== undefined) {
    return entity.position;
  }

  if (entity.parentEntityId === undefined) {
    return undefined;
  }

  const parent = entitiesById.get(entity.parentEntityId);
  const parentPosition =
    parent === undefined
      ? undefined
      : scenarioEntityWorldPosition(parent, entitiesById);

  if (parentPosition === undefined) {
    return undefined;
  }

  if (entity.relationToParent === "in_front_of") {
    return {
      x: parentPosition.x,
      y: parentPosition.y,
      z: parentPosition.z - 4
    };
  }

  if (entity.relationToParent === "near") {
    return {
      x: parentPosition.x + 4,
      y: parentPosition.y,
      z: parentPosition.z
    };
  }

  return {
    x: parentPosition.x,
    y: parentPosition.y,
    z: parentPosition.z
  };
}

function setScenarioBlock(
  editedChunks: Map<string, Chunk>,
  worldX: number,
  worldY: number,
  worldZ: number,
  block: BlockId
): void {
  if (worldY < 0 || worldY >= CHUNK_SIZE) {
    return;
  }

  const coord = {
    x: worldToChunkCoord(worldX),
    y: 0,
    z: worldToChunkCoord(worldZ)
  };
  const id = chunkId(coord);
  const chunk =
    editedChunks.get(id) ?? loadedChunks.get(id) ?? worldStore.loadChunk(coord);

  chunk.setBlock(
    localBlockCoord(worldX),
    localBlockCoord(worldY),
    localBlockCoord(worldZ),
    block
  );
  editedChunks.set(id, chunk);
}

function commitScenarioEdits(editedChunks: ReadonlyMap<string, Chunk>): void {
  for (const [id, chunk] of editedChunks) {
    worldStore.saveChunk(chunk);

    if (!loadedChunks.has(id)) {
      continue;
    }

    const restoredChunk = worldStore.loadChunk(chunk.coord);
    loadedChunks.set(id, restoredChunk);
    removeRenderedChunk(id);
    renderChunk(restoredChunk);
  }
}

function syncVisibleChunks(): void {
  const center = chunkCoordFromWorldPosition(playerCamera.position);
  const sync = syncLoadedChunks(
    worldStore,
    loadedChunks,
    center,
    VIEW_DISTANCE_CHUNKS
  );
  loadedChunks = sync.chunks;

  for (const removedId of sync.removedIds) {
    removeRenderedChunk(removedId);
  }

  for (const addedId of sync.addedIds) {
    const addedChunk = loadedChunks.get(addedId);

    if (addedChunk !== undefined) {
      renderChunk(addedChunk);
    }
  }
}

function updateAiRegion(): void {
  const center = chunkCoordFromWorldPosition(playerCamera.position);
  const nextRegionId = regionIdFromChunk(center);

  if (nextRegionId === activeRegionId) {
    return;
  }

  activeRegionId = nextRegionId;
  const enrichment = aiRuntime.enterRegion(nextRegionId);
  renderAiPanel();
  void enrichment.then(() => {
    materializeScenarioEntities(aiRuntime.snapshot().scenarioEntities);
    renderAiPanel();
  });
}

function findTargetedBlock(lookDirection: THREE.Vector3): RenderTarget | undefined {
  let nearest: RenderTarget | undefined;

  for (const [currentChunkKey, currentChunk] of loadedChunks) {
    const origin = chunkWorldOrigin(currentChunk.coord);
    const localTarget = raycastChunk(currentChunk, {
      origin: {
        x: camera.position.x - origin.x,
        y: camera.position.y - origin.y,
        z: camera.position.z - origin.z
      },
      direction: lookDirection,
      maxDistance: 8
    });

    if (
      localTarget === undefined ||
      (nearest !== undefined &&
        localTarget.distance >= nearest.localTarget.distance)
    ) {
      continue;
    }

    nearest = {
      chunkKey: currentChunkKey,
      chunk: currentChunk,
      origin,
      localTarget
    };
  }

  return nearest;
}

function adjacentPlacementTarget(
  target: RenderTarget
): { chunkKey: string; chunk: Chunk; position: BlockPosition } | undefined {
  const worldPosition = {
    x: target.origin.x + target.localTarget.adjacentPosition.x,
    y: target.origin.y + target.localTarget.adjacentPosition.y,
    z: target.origin.z + target.localTarget.adjacentPosition.z
  };

  if (worldPosition.y < 0 || worldPosition.y >= CHUNK_SIZE) {
    return undefined;
  }

  const coord = {
    x: worldToChunkCoord(worldPosition.x),
    y: 0,
    z: worldToChunkCoord(worldPosition.z)
  };
  const targetChunkKey = chunkId(coord);
  const targetChunk = loadedChunks.get(targetChunkKey);

  if (targetChunk === undefined) {
    return undefined;
  }

  return {
    chunkKey: targetChunkKey,
    chunk: targetChunk,
    position: {
      x: localBlockCoord(worldPosition.x),
      y: localBlockCoord(worldPosition.y),
      z: localBlockCoord(worldPosition.z)
    }
  };
}

function removeRenderedChunk(targetChunkKey: string): void {
  const rendered = renderedChunks.get(targetChunkKey);

  if (rendered === undefined) {
    return;
  }

  terrain.remove(rendered.mesh);
  terrain.remove(rendered.boundary);
  rendered.mesh.geometry.dispose();
  rendered.boundary.geometry.dispose();
  disposeMaterial(rendered.boundary.material);
  renderedChunks.delete(targetChunkKey);
}

function createChunkBoundary(origin: THREE.Vector3): THREE.LineSegments {
  const geometry = new THREE.EdgesGeometry(
    new THREE.BoxGeometry(CHUNK_SIZE, CHUNK_SIZE, CHUNK_SIZE)
  );
  const boundary = new THREE.LineSegments(
    geometry,
    new THREE.LineBasicMaterial({
      color: 0xd7f3ff,
      transparent: true,
      opacity: 0.16
    })
  );
  boundary.position.set(
    origin.x + CHUNK_SIZE / 2,
    origin.y + CHUNK_SIZE / 2,
    origin.z + CHUNK_SIZE / 2
  );
  return boundary;
}

function chunkWorldOrigin(coord: { x: number; y: number; z: number }): THREE.Vector3 {
  return new THREE.Vector3(
    coord.x * CHUNK_SIZE,
    coord.y * CHUNK_SIZE,
    coord.z * CHUNK_SIZE
  );
}

function groundHeightAt(worldX: number, worldZ: number): number | undefined {
  const coord = {
    x: worldToChunkCoord(worldX),
    y: 0,
    z: worldToChunkCoord(worldZ)
  };
  const chunk = loadedChunks.get(chunkId(coord));

  if (chunk === undefined) {
    return undefined;
  }

  const localX = localBlockCoord(worldX);
  const localZ = localBlockCoord(worldZ);

  for (let y = CHUNK_SIZE - 1; y >= 0; y -= 1) {
    const block = chunk.getBlock(localX, y, localZ);

    if (block !== "air" && block !== "leaves") {
      return y + 1;
    }
  }

  return undefined;
}

function regionIdFromChunk(coord: { x: number; z: number }): string {
  return `region:${coord.x}:${coord.z}`;
}

function renderAiPanel(): void {
  const snapshot = aiRuntime.snapshot();
  aiRegionName.textContent = snapshot.region?.name ?? "Uncharted Region";
  aiRegionTheme.textContent =
    snapshot.region?.theme ?? `AI Director ${snapshot.status}`;

  aiLoreList.replaceChildren(
    ...snapshot.loreEntries.map((entry) => {
      const item = document.createElement("li");
      const title = document.createElement("strong");
      const body = document.createElement("span");
      title.textContent = entry.title;
      body.textContent = entry.body;
      item.append(title, body);
      return item;
    })
  );

  if (snapshot.loreEntries.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.textContent = "No lore written here yet.";
    aiLoreList.append(emptyItem);
  }

  aiScenarioList.replaceChildren(
    ...snapshot.scenarioEntities.map((entity) => {
      const item = document.createElement("li");
      const heading = document.createElement("strong");
      const description = document.createElement("span");
      const metadata = document.createElement("code");

      heading.textContent =
        entity.quantity === undefined
          ? entity.label
          : `${entity.quantity}x ${entity.label}`;
      description.textContent = entity.description;
      metadata.textContent = scenarioEntityMetadata(entity);
      item.append(heading, description, metadata);
      return item;
    })
  );

  if (snapshot.scenarioEntities.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.textContent = "No scenario entities generated yet.";
    aiScenarioList.append(emptyItem);
  }

  if (snapshot.pendingQuestion === undefined) {
    aiQuestionPrompt.textContent = "No NPC questions yet.";
    aiAnswerInput.disabled = true;
  } else {
    aiQuestionPrompt.textContent = snapshot.pendingQuestion.prompt;
    aiAnswerInput.disabled = false;
  }

  aiDebugList.replaceChildren(
    ...snapshot.debugEntries.slice(-8).map((entry) => {
      const item = document.createElement("li");
      item.textContent =
        entry.kind === "request"
          ? `${entry.regionId}: request ${entry.status}`
          : `${entry.regionId}: ${entry.toolName} ${
              entry.ok ? "ok" : entry.errorCode ?? "failed"
            }`;
      return item;
    })
  );
}

function scenarioEntityMetadata(
  entity: ReturnType<GameAiRuntime["snapshot"]>["scenarioEntities"][number]
): string {
  const parts = [`id=${entity.entityId}`, `type=${entity.entityType}`];

  if (entity.position !== undefined) {
    parts.push(
      `at=${entity.position.x},${entity.position.y},${entity.position.z}`
    );
  }

  if (
    entity.parentEntityId !== undefined &&
    entity.relationToParent !== undefined
  ) {
    parts.push(`${entity.relationToParent}=${entity.parentEntityId}`);
  } else if (entity.parentEntityId !== undefined) {
    parts.push(`parent=${entity.parentEntityId}`);
  }

  return parts.join("  ");
}

function renderInventoryPanel(): void {
  hotbar.replaceChildren(
    ...PLACEABLE_BLOCKS.map((block, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.title = `${index + 1}: ${itemLabel(block)}`;
      button.className = `hotbar-slot${
        inventory.selectedBlock === block ? " is-selected" : ""
      }`;
      button.addEventListener("click", () => {
        inventory = selectBlock(inventory, block);
        renderInventoryPanel();
      });
      button.append(createItemIcon(block), createCountBadge(itemCount(inventory, block)));
      return button;
    })
  );

  const visibleItems = [...CRAFTING_ITEMS, ...TOOL_ITEMS].filter((item) => {
    return itemCount(inventory, item) > 0 || item === "stick";
  });

  inventoryItems.replaceChildren(
    ...visibleItems.map((item) => {
      const box = document.createElement("div");
      const toolDefinition = toolDefinitionForItem(item);
      box.className = "inventory-item";
      box.title =
        toolDefinition !== undefined
          ? `${itemLabel(item)}: ${toolDefinition.effect}`
          : itemLabel(item);
      box.append(createItemIcon(item), createCountBadge(itemCount(inventory, item)));
      return box;
    })
  );
}

function renderMovementDebug(): void {
  const keys =
    pressedKeys.size === 0 ? "-" : Array.from(pressedKeys.values()).join(",");
  movementDebug.textContent = `Move: ${keys} x:${playerCamera.position.x.toFixed(
    1
  )} z:${playerCamera.position.z.toFixed(1)} ${
    playerCamera.grounded ? "ground" : "air"
  }`;
}

function renderKeyboardDebug(event: KeyboardEvent): void {
  const target = event.target;
  const targetName =
    target instanceof Element ? target.tagName.toLowerCase() : "unknown";
  keyboardDebug.textContent = `Last: ${event.type} key=${event.key || "-"} code=${
    event.code || "-"
  } target=${targetName}`;
}

function blockFromHotbarKey(code: string): PlaceableBlockId | undefined {
  if (!code.startsWith("Digit")) {
    return undefined;
  }

  const index = Number(code.slice("Digit".length)) - 1;
  return PLACEABLE_BLOCKS[index];
}

function itemLabel(item: InventoryItemId): string {
  return item
    .split("_")
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(" ");
}

function toggleCraftingDialog(size: CraftingGridSize): void {
  if (craftingMode === size) {
    closeCraftingDialog();
    return;
  }

  openCraftingDialog(size);
}

function openCraftingDialog(size: CraftingGridSize): void {
  craftingMode = size;
  craftingSlots = Array.from({ length: size * size }, () => undefined);
  pressedKeys.clear();

  if (isPointerLocked()) {
    document.exitPointerLock();
  }

  renderCraftingDialog();
}

function closeCraftingDialog(): void {
  craftingMode = undefined;
  craftingSlots = [];
  pressedKeys.clear();
  renderCraftingDialog();
  gameCanvas.focus();
}

function renderCraftingDialog(): void {
  craftingDialog.hidden = craftingMode === undefined;

  if (craftingMode === undefined) {
    craftingGrid.replaceChildren();
    craftingOutput.replaceChildren();
    craftingHint.textContent = "";
    return;
  }

  const size = craftingMode;
  const recipe = findMatchingRecipe(size, craftingSlots);
  craftingTitle.textContent = size === 2 ? "Inventory Crafting" : "Crafting Table";
  craftingGrid.style.setProperty("--crafting-grid-size", String(size));
  craftingGrid.replaceChildren(
    ...craftingSlots.map((slot, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "crafting-slot";
      button.title =
        slot === undefined ? "Empty crafting slot" : `Slot: ${itemLabel(slot)}`;
      button.addEventListener("click", () => {
        cycleCraftingSlot(index);
      });

      if (slot === undefined) {
        const empty = document.createElement("span");
        empty.className = "item-icon item-empty";
        button.append(empty);
      } else {
        button.append(createItemIcon(slot));
      }

      return button;
    })
  );

  craftingOutput.className = `crafting-output${
    recipe !== undefined && canCraftCurrentRecipe() ? " is-ready" : ""
  }`;
  craftingOutput.disabled = recipe === undefined || !canCraftCurrentRecipe();
  craftingOutput.replaceChildren(
    recipe === undefined
      ? createTextNode("No match")
      : createOutputContent(recipe.output.item, recipe.output.count)
  );
  craftingHint.textContent =
    size === 2
      ? "Click slots to choose wood, planks, stone, or sticks. Press E to close."
      : "Use stone and sticks for axe, pickaxe, or sword recipes.";
}

function cycleCraftingSlot(index: number): void {
  const current = craftingSlots[index];
  const options: CraftingSlot[] = [
    undefined,
    ...CRAFTING_ITEMS.filter((item) => itemCount(inventory, item) > 0)
  ];
  const currentIndex = options.indexOf(current);
  craftingSlots[index] = options[(currentIndex + 1) % options.length];
  renderCraftingDialog();
}

function craftCurrentGrid(): void {
  if (craftingMode === undefined) {
    return;
  }

  const result = craftGrid(inventory, craftingMode, craftingSlots);

  if (!result.crafted) {
    return;
  }

  inventory = result.inventory;
  craftingSlots = Array.from(
    { length: craftingMode * craftingMode },
    () => undefined
  );
  renderInventoryPanel();
  renderCraftingDialog();
  playAudio("craft");
}

function canCraftCurrentRecipe(): boolean {
  if (craftingMode === undefined) {
    return false;
  }

  return craftGrid(inventory, craftingMode, craftingSlots).crafted;
}

function createItemIcon(item: InventoryItemId): HTMLElement {
  const icon = document.createElement("span");
  icon.className = `item-icon item-${item.replaceAll("_", "-")}`;
  icon.textContent = itemSymbol(item);
  return icon;
}

function createCountBadge(count: number): HTMLElement {
  const badge = document.createElement("span");
  badge.className = "item-count";
  badge.textContent = count > 0 ? String(count) : "";
  return badge;
}

function createOutputContent(item: InventoryItemId, count: number): DocumentFragment {
  const fragment = document.createDocumentFragment();
  fragment.append(createItemIcon(item), createCountBadge(count));
  return fragment;
}

function createTextNode(text: string): Text {
  return document.createTextNode(text);
}

function itemSymbol(item: InventoryItemId): string {
  switch (item) {
    case "grass":
      return "G";
    case "dirt":
      return "D";
    case "stone":
      return "S";
    case "wood":
      return "W";
    case "leaves":
      return "L";
    case "planks":
      return "P";
    case "crafting_table":
      return "T";
    case "stick":
      return "/";
    case "axe":
      return "A";
    case "pickaxe":
      return "X";
    case "sword":
      return "!";
  }
}

function updateDayNight(): void {
  const state = dayNightStateAt(elapsedWorldSeconds);
  const sky = new THREE.Color(0x111827).lerp(
    new THREE.Color(0x87b5d7),
    state.daylight
  );
  const fog = new THREE.Color(0x162033).lerp(
    new THREE.Color(0x87b5d7),
    state.daylight
  );

  renderer.setClearColor(sky);
  scene.fog = new THREE.Fog(fog, 30, 90);
  ambientLight.intensity = 0.38 + state.daylight * 1.12;
  ambientLight.color.set(new THREE.Color(0x65708f).lerp(new THREE.Color(0xb8d4ff), state.daylight));
  sun.intensity = 0.15 + state.daylight * 2.35;
  sun.color.set(new THREE.Color(0x8fb4ff).lerp(new THREE.Color(0xfff4d0), state.daylight));
  sun.position.set(
    state.sunPosition.x,
    state.sunPosition.y,
    state.sunPosition.z
  );
}

function playAudio(event: AudioEvent): void {
  const dispatch = dispatchAudioEvent(audioSettings, event);

  if (dispatch === undefined) {
    return;
  }

  audioEngine ??= new BrowserAudioEngine();
  audioEngine.play(dispatch.event, dispatch.volume);
}

function updateAmbientAudio(): void {
  audioEngine ??= new BrowserAudioEngine();
  audioEngine.setAmbient(audioSettings);
}

class BrowserAudioEngine {
  private readonly context: AudioContext;
  private ambientOscillator: OscillatorNode | undefined;
  private ambientGain: GainNode | undefined;

  constructor() {
    this.context = new AudioContext();
  }

  play(event: AudioEvent, volume: number): void {
    void this.context.resume();
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = event === "craft" ? "triangle" : "square";
    oscillator.frequency.value = soundFrequency(event);
    gain.gain.setValueAtTime(volume * 0.08, this.context.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      this.context.currentTime + 0.12
    );
    oscillator.connect(gain).connect(this.context.destination);
    oscillator.start();
    oscillator.stop(this.context.currentTime + 0.13);
  }

  setAmbient(settings: AudioSettings): void {
    void this.context.resume();

    if (settings.muted || settings.volume <= 0) {
      this.stopAmbient();
      return;
    }

    if (this.ambientOscillator === undefined || this.ambientGain === undefined) {
      this.ambientOscillator = this.context.createOscillator();
      this.ambientGain = this.context.createGain();
      this.ambientOscillator.type = "sine";
      this.ambientOscillator.frequency.value = 110;
      this.ambientOscillator.connect(this.ambientGain).connect(this.context.destination);
      this.ambientOscillator.start();
    }

    this.ambientGain.gain.setTargetAtTime(
      settings.volume * 0.025,
      this.context.currentTime,
      0.2
    );
  }

  private stopAmbient(): void {
    if (this.ambientGain === undefined) {
      return;
    }

    this.ambientGain.gain.setTargetAtTime(0, this.context.currentTime, 0.1);
  }
}

function soundFrequency(event: AudioEvent): number {
  switch (event) {
    case "ambient":
      return 110;
    case "mine":
      return 150;
    case "place":
      return 230;
    case "craft":
      return 440;
  }
}

function createTerrainTexture(): THREE.Texture {
  const texture = new THREE.TextureLoader().load(terrainTextureUrl);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function disposeMaterial(material: THREE.Material | THREE.Material[]): void {
  if (Array.isArray(material)) {
    for (const item of material) {
      item.dispose();
    }
    return;
  }

  material.dispose();
}

function requireElement<TElement extends Element>(
  element: TElement | null,
  selector: string
): TElement {
  if (element === null) {
    throw new Error(`Missing renderer DOM element: ${selector}`);
  }

  return element;
}
