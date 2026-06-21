import * as THREE from "three";

import { CHUNK_SIZE } from "../world/constants";
import { generateChunk, type BlockId } from "../world/terrain";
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
const cameraTarget = new THREE.Vector3(8, 3, 8);

const sun = new THREE.DirectionalLight(0xfff4d0, 2.5);
sun.position.set(16, 32, 20);
scene.add(sun);
scene.add(new THREE.AmbientLight(0xb8d4ff, 1.5));

const terrain = new THREE.Group();
terrain.position.set(-CHUNK_SIZE / 2, 0, -CHUNK_SIZE / 2);
scene.add(terrain);

buildChunkMesh();

let yaw = Math.PI / 4;
let pitch = 0.65;
let distance = 34;
let dragging = false;
let lastPointer = { x: 0, y: 0 };

gameCanvas.addEventListener("pointerdown", (event) => {
  dragging = true;
  lastPointer = { x: event.clientX, y: event.clientY };
  gameCanvas.setPointerCapture(event.pointerId);
});

gameCanvas.addEventListener("pointermove", (event) => {
  if (!dragging) {
    return;
  }

  const deltaX = event.clientX - lastPointer.x;
  const deltaY = event.clientY - lastPointer.y;
  lastPointer = { x: event.clientX, y: event.clientY };

  yaw -= deltaX * 0.008;
  pitch = THREE.MathUtils.clamp(pitch + deltaY * 0.006, 0.2, 1.25);
});

gameCanvas.addEventListener("pointerup", (event) => {
  dragging = false;
  gameCanvas.releasePointerCapture(event.pointerId);
});

gameCanvas.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    distance = THREE.MathUtils.clamp(distance + event.deltaY * 0.02, 18, 65);
  },
  { passive: false }
);

window.addEventListener("resize", resize);
resize();
animate();

function buildChunkMesh(): void {
  const chunk = generateChunk({
    seed: "first-playable-view",
    coord: { x: 0, y: 0, z: 0 }
  });
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const meshes = new Map<BlockId, THREE.InstancedMesh>();
  const counts = new Map<BlockId, number>();

  for (const block of ["grass", "dirt", "stone"] as const) {
    const mesh = new THREE.InstancedMesh(
      geometry,
      new THREE.MeshLambertMaterial({ color: blockColor(block) }),
      chunk.blocks.filter((item) => item === block).length
    );
    mesh.count = 0;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    meshes.set(block, mesh);
    counts.set(block, 0);
    terrain.add(mesh);
  }

  const matrix = new THREE.Matrix4();

  for (let y = 0; y < CHUNK_SIZE; y += 1) {
    for (let z = 0; z < CHUNK_SIZE; z += 1) {
      for (let x = 0; x < CHUNK_SIZE; x += 1) {
        const block = chunk.getBlock(x, y, z);

        if (block === "air") {
          continue;
        }

        const mesh = meshes.get(block);
        const index = counts.get(block) ?? 0;

        if (mesh === undefined) {
          continue;
        }

        matrix.makeTranslation(x + 0.5, y + 0.5, z + 0.5);
        mesh.setMatrixAt(index, matrix);
        counts.set(block, index + 1);
      }
    }
  }

  for (const [block, mesh] of meshes) {
    mesh.count = counts.get(block) ?? 0;
    mesh.instanceMatrix.needsUpdate = true;
  }
}

function blockColor(block: BlockId): number {
  switch (block) {
    case "grass":
      return 0x4f9a3a;
    case "dirt":
      return 0x7a5133;
    case "stone":
      return 0x7d858c;
    case "air":
      return 0x000000;
  }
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

  const x = cameraTarget.x + Math.cos(yaw) * Math.cos(pitch) * distance;
  const y = cameraTarget.y + Math.sin(pitch) * distance;
  const z = cameraTarget.z + Math.sin(yaw) * Math.cos(pitch) * distance;

  camera.position.set(x, y, z);
  camera.lookAt(cameraTarget);
  renderer.render(scene, camera);
}
