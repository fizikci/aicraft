export interface Vector3State {
  x: number;
  y: number;
  z: number;
}

export interface PlayerCameraState {
  position: Vector3State;
  yaw: number;
  pitch: number;
}

export interface MovementInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

export interface MouseLookInput {
  movementX: number;
  movementY: number;
}

export const PLAYER_MOVE_SPEED = 10;
export const MOUSE_SENSITIVITY = 0.0015;
export const MAX_MOUSE_MOVEMENT = 80;
export const MAX_PITCH = Math.PI / 2 - 0.01;

export function createDefaultPlayerCamera(): PlayerCameraState {
  return {
    position: { x: 8, y: 10, z: 24 },
    yaw: 0,
    pitch: -0.35
  };
}

export function movePlayerCamera(
  camera: PlayerCameraState,
  input: MovementInput,
  deltaSeconds: number
): PlayerCameraState {
  const forward = Number(input.forward) - Number(input.backward);
  const strafe = Number(input.right) - Number(input.left);
  const vertical = Number(input.up) - Number(input.down);
  const horizontalLength = Math.hypot(forward, strafe);
  const horizontalScale = horizontalLength === 0 ? 0 : 1 / horizontalLength;
  const distance = PLAYER_MOVE_SPEED * deltaSeconds;
  const sinYaw = Math.sin(camera.yaw);
  const cosYaw = Math.cos(camera.yaw);

  const localForward = forward * horizontalScale;
  const localStrafe = strafe * horizontalScale;

  return {
    ...camera,
    position: {
      x:
        camera.position.x +
        (localStrafe * cosYaw + localForward * sinYaw) * distance,
      y: camera.position.y + vertical * distance,
      z:
        camera.position.z +
        (localStrafe * -sinYaw + localForward * -cosYaw) * distance
    }
  };
}

export function applyMouseLook(
  camera: PlayerCameraState,
  input: MouseLookInput
): PlayerCameraState {
  const movementX = clamp(
    finiteOrZero(input.movementX),
    -MAX_MOUSE_MOVEMENT,
    MAX_MOUSE_MOVEMENT
  );
  const movementY = clamp(
    finiteOrZero(input.movementY),
    -MAX_MOUSE_MOVEMENT,
    MAX_MOUSE_MOVEMENT
  );

  return {
    ...camera,
    yaw: camera.yaw + movementX * MOUSE_SENSITIVITY,
    pitch: clamp(
      camera.pitch - movementY * MOUSE_SENSITIVITY,
      -MAX_PITCH,
      MAX_PITCH
    )
  };
}

function finiteOrZero(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
