import * as THREE from "three";

import {
  applyMouseLook,
  createDefaultPlayerCamera,
  movePlayerCamera,
  type MovementInput
} from "./playerCamera";
import { mineBlock, placeBlock } from "../world/blockEditing";
import { raycastChunk, type TargetedBlock } from "../world/blockTargeting";
import { CHUNK_SIZE } from "../world/constants";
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
terrain.position.set(-CHUNK_SIZE / 2, 0, -CHUNK_SIZE / 2);
scene.add(terrain);

const chunkCoord = { x: 0, y: 0, z: 0 };
const worldStore = new WorldStore({ seed: "first-playable-view" });
let chunk = worldStore.loadChunk(chunkCoord);
let terrainMesh: THREE.Mesh | undefined;
let targetedBlock: TargetedBlock | undefined;

const highlight = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02)),
  new THREE.LineBasicMaterial({ color: 0xf6f0a8 })
);
highlight.visible = false;
scene.add(highlight);

buildChunkMesh(chunk);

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

function buildChunkMesh(meshChunk: Chunk): void {
  if (terrainMesh !== undefined) {
    terrain.remove(terrainMesh);
    terrainMesh.geometry.dispose();
    disposeMaterial(terrainMesh.material);
  }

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

  terrainMesh = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({ vertexColors: true })
  );
  terrainMesh.castShadow = false;
  terrainMesh.receiveShadow = true;
  terrain.add(terrainMesh);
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
  targetedBlock = raycastChunk(chunk, {
    origin: {
      x: camera.position.x - terrain.position.x,
      y: camera.position.y - terrain.position.y,
      z: camera.position.z - terrain.position.z
    },
    direction: lookDirection,
    maxDistance: 8
  });

  if (targetedBlock === undefined) {
    highlight.visible = false;
    return;
  }

  highlight.position.set(
    terrain.position.x + targetedBlock.position.x + 0.5,
    terrain.position.y + targetedBlock.position.y + 0.5,
    terrain.position.z + targetedBlock.position.z + 0.5
  );
  highlight.visible = true;
}

function mineTargetedBlock(): void {
  if (targetedBlock === undefined) {
    return;
  }

  const result = mineBlock(chunk, targetedBlock.position);

  if (result.changed) {
    saveAndRebuildChunk();
  }
}

function placeBlockNextToTarget(): void {
  if (targetedBlock === undefined) {
    return;
  }

  const result = placeBlock(chunk, targetedBlock.adjacentPosition, "grass");

  if (result.changed) {
    saveAndRebuildChunk();
  }
}

function saveAndRebuildChunk(): void {
  worldStore.saveChunk(chunk);
  chunk = worldStore.loadChunk(chunkCoord);
  buildChunkMesh(chunk);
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
