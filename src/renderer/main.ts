import * as THREE from "three";

import {
  applyMouseLook,
  createDefaultPlayerCamera,
  movePlayerCamera,
  type MovementInput
} from "./playerCamera";
import { CHUNK_SIZE } from "../world/constants";
import { generateChunkMeshData } from "../world/chunkMesh";
import { generateChunk } from "../world/terrain";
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

buildChunkMesh();

const pressedKeys = new Set<string>();
let lastFrameTime = performance.now();

gameCanvas.addEventListener("pointerdown", (event) => {
  if (event.button === 0) {
    void gameCanvas.requestPointerLock();
  }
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

function buildChunkMesh(): void {
  const chunk = generateChunk({
    seed: "first-playable-view",
    coord: { x: 0, y: 0, z: 0 }
  });
  const meshData = generateChunkMeshData(chunk);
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
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  terrain.add(mesh);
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
