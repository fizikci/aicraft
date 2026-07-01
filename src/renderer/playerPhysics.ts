import type { MovementInput, PlayerCameraState, Vector3State } from "./playerCamera";
import { PLAYER_MOVE_SPEED } from "./playerCamera";

export interface PlayerPhysicsState extends PlayerCameraState {
  verticalVelocity: number;
  grounded: boolean;
}

export interface GroundedMovementInput extends MovementInput {
  jump: boolean;
}

export type GroundHeightAt = (x: number, z: number) => number | undefined;

export const PLAYER_EYE_HEIGHT = 1.7;
export const PLAYER_GRAVITY = 24;
export const PLAYER_JUMP_SPEED = 8;
export const MAX_STEP_HEIGHT = 1.1;

export function createDefaultPlayerPhysics(): PlayerPhysicsState {
  return {
    position: { x: 8, y: 10, z: 24 },
    yaw: 0,
    pitch: -0.35,
    verticalVelocity: 0,
    grounded: false
  };
}

export function movePlayerWithPhysics(
  player: PlayerPhysicsState,
  input: GroundedMovementInput,
  deltaSeconds: number,
  groundHeightAt: GroundHeightAt
): PlayerPhysicsState {
  const currentGround = groundHeightAt(player.position.x, player.position.z);
  const standingY =
    currentGround === undefined ? undefined : currentGround + PLAYER_EYE_HEIGHT;
  const grounded =
    standingY !== undefined &&
    player.verticalVelocity <= 0 &&
    player.position.y <= standingY + 0.05;
  const resolvedHorizontal = moveHorizontally(player, input, deltaSeconds);
  let verticalVelocity = grounded && input.jump ? PLAYER_JUMP_SPEED : player.verticalVelocity;
  let y = player.position.y + verticalVelocity * deltaSeconds;

  if (!grounded || input.jump) {
    verticalVelocity -= PLAYER_GRAVITY * deltaSeconds;
  }

  const resolvedGround = groundHeightAt(resolvedHorizontal.x, resolvedHorizontal.z);
  const resolvedStandingY =
    resolvedGround === undefined ? undefined : resolvedGround + PLAYER_EYE_HEIGHT;

  if (
    grounded &&
    !input.jump &&
    standingY !== undefined &&
    resolvedStandingY !== undefined &&
    Math.abs(resolvedStandingY - standingY) <= MAX_STEP_HEIGHT
  ) {
    return {
      ...player,
      position: { ...resolvedHorizontal, y: resolvedStandingY },
      verticalVelocity: 0,
      grounded: true
    };
  }

  if (
    resolvedStandingY !== undefined &&
    verticalVelocity <= 0 &&
    y <= resolvedStandingY
  ) {
    y = resolvedStandingY;
    verticalVelocity = 0;
    return {
      ...player,
      position: { ...resolvedHorizontal, y },
      verticalVelocity,
      grounded: true
    };
  }

  return {
    ...player,
    position: { ...resolvedHorizontal, y },
    verticalVelocity,
    grounded: false
  };
}

function moveHorizontally(
  player: PlayerPhysicsState,
  input: MovementInput,
  deltaSeconds: number
): Vector3State {
  const forward = Number(input.forward) - Number(input.backward);
  const strafe = Number(input.right) - Number(input.left);
  const horizontalLength = Math.hypot(forward, strafe);
  const horizontalScale = horizontalLength === 0 ? 0 : 1 / horizontalLength;
  const distance = PLAYER_MOVE_SPEED * deltaSeconds;
  const sinYaw = Math.sin(player.yaw);
  const cosYaw = Math.cos(player.yaw);
  const localForward = forward * horizontalScale;
  const localStrafe = strafe * horizontalScale;

  return {
    x:
      player.position.x +
      (localStrafe * cosYaw + localForward * sinYaw) * distance,
    y: player.position.y,
    z:
      player.position.z +
      (localStrafe * -sinYaw + localForward * -cosYaw) * distance
  };
}
