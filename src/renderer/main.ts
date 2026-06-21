import * as THREE from "three";

import {
  applyMouseLook,
  createDefaultPlayerCamera,
  movePlayerCamera,
  type MovementInput
} from "./playerCamera";
import type { BlockPosition } from "../world/blockEditing";
import { mineBlock, placeBlock } from "../world/blockEditing";
import { raycastChunk, type TargetedBlock } from "../world/blockTargeting";
import {
  chunkCoordFromWorldPosition,
  syncLoadedChunks
} from "../world/chunkStreaming";
import { CHUNK_SIZE } from "../world/constants";
import { chunkId, localBlockCoord, worldToChunkCoord } from "../world/coordinates";
import { generateChunkMeshData } from "../world/chunkMesh";
import type { Chunk } from "../world/terrain";
import { WorldStore } from "../world/worldStore";
import "./style.css";

const canvas = document.querySelector<HTMLCanvasElement>("#game");

if (canvas === null) {
  throw new Error("Missing #game canvas");
}

const gameCanvas = canvas;
const renderer = new THREE.WebGLRenderer({ antialias: true, canvas: gameCanvas });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x87b5d7);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x87b5d7, 30, 90);

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
let playerCamera = createDefaultPlayerCamera();

const sun = new THREE.DirectionalLight(0xfff4d0, 2.5);
sun.position.set(16, 32, 20);
scene.add(sun);
scene.add(new THREE.AmbientLight(0xb8d4ff, 1.5));

const terrain = new THREE.Group();
scene.add(terrain);

const VIEW_DISTANCE_CHUNKS = 1;
const worldStore = new WorldStore({ seed: "first-playable-view" });
let loadedChunks = new Map<string, Chunk>();
const renderedChunks = new Map<string, RenderedChunk>();
let targetedBlock: RenderTarget | undefined;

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

const pressedKeys = new Set<string>();
let lastFrameTime = performance.now();

gameCanvas.addEventListener("pointerdown", (event) => {
  if (!isPointerLocked()) {
    void gameCanvas.requestPointerLock();
    return;
  }

  if (event.button === 0) {
    event.preventDefault();
    mineTargetedBlock();
  } else if (event.button === 2) {
    event.preventDefault();
    placeBlockNextToTarget();
  }
});

gameCanvas.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

document.addEventListener("pointerlockchange", () => {
  gameCanvas.classList.toggle("is-pointer-locked", isPointerLocked());
});

document.addEventListener("mousemove", (event) => {
  if (!isPointerLocked()) {
    return;
  }

  playerCamera = applyMouseLook(playerCamera, {
    movementX: event.movementX,
    movementY: event.movementY
  });
});

window.addEventListener("keydown", (event) => {
  if (event.repeat) {
    return;
  }

  if (event.code === "KeyR") {
    playerCamera = createDefaultPlayerCamera();
    return;
  }

  if (isMovementKey(event.code)) {
    event.preventDefault();
    pressedKeys.add(event.code);
  }
});

window.addEventListener("keyup", (event) => {
  if (isMovementKey(event.code)) {
    event.preventDefault();
    pressedKeys.delete(event.code);
  }
});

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
  geometry.setIndex(meshData.indices);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({ vertexColors: true })
  );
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

  playerCamera = movePlayerCamera(
    playerCamera,
    movementInputFromKeys(pressedKeys),
    deltaSeconds
  );
  syncVisibleChunks();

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
  renderer.render(scene, camera);
}

function movementInputFromKeys(keys: ReadonlySet<string>): MovementInput {
  return {
    forward: keys.has("KeyW"),
    backward: keys.has("KeyS"),
    left: keys.has("KeyA"),
    right: keys.has("KeyD"),
    up: keys.has("Space"),
    down: keys.has("ShiftLeft") || keys.has("ShiftRight")
  };
}

function isMovementKey(code: string): boolean {
  return [
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "Space",
    "ShiftLeft",
    "ShiftRight"
  ].includes(code);
}

function isPointerLocked(): boolean {
  return document.pointerLockElement === gameCanvas;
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

  const result = mineBlock(targetedBlock.chunk, targetedBlock.localTarget.position);

  if (result.changed) {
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

  const result = placeBlock(placement.chunk, placement.position, "grass");

  if (result.changed) {
    saveAndRebuildChunk(placement.chunkKey, placement.chunk);
  }
}

function saveAndRebuildChunk(targetChunkKey: string, editedChunk: Chunk): void {
  worldStore.saveChunk(editedChunk);
  const restoredChunk = worldStore.loadChunk(editedChunk.coord);
  loadedChunks.set(targetChunkKey, restoredChunk);
  removeRenderedChunk(targetChunkKey);
  renderChunk(restoredChunk);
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
  disposeMaterial(rendered.mesh.material);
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

function disposeMaterial(material: THREE.Material | THREE.Material[]): void {
  if (Array.isArray(material)) {
    for (const item of material) {
      item.dispose();
    }
    return;
  }

  material.dispose();
}
