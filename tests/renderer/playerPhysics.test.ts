import { describe, expect, it } from "vitest";

import type { MovementInput } from "@/renderer/playerCamera";
import {
  movePlayerWithPhysics,
  PLAYER_EYE_HEIGHT,
  type GroundedMovementInput,
  type PlayerPhysicsState
} from "@/renderer/playerPhysics";

describe("player physics", () => {
  it("keeps the player at eye height above flat ground", () => {
    const player = groundedPlayer({ y: 5 + PLAYER_EYE_HEIGHT });

    const moved = movePlayerWithPhysics(player, input({ forward: true }), 0.1, () => 5);

    expect(moved.grounded).toBe(true);
    expect(moved.position.y).toBeCloseTo(5 + PLAYER_EYE_HEIGHT);
    expect(moved.position.z).toBeLessThan(player.position.z);
  });

  it("jumps with Space only while grounded", () => {
    const player = groundedPlayer({ y: 5 + PLAYER_EYE_HEIGHT });

    const jumped = movePlayerWithPhysics(player, input({ jump: true }), 0.1, () => 5);

    expect(jumped.grounded).toBe(false);
    expect(jumped.position.y).toBeGreaterThan(player.position.y);
    expect(jumped.verticalVelocity).toBeGreaterThan(0);
  });

  it("applies gravity while airborne", () => {
    const player = airbornePlayer({ y: 10, verticalVelocity: 0 });

    const falling = movePlayerWithPhysics(player, input({}), 0.2, () => 5);

    expect(falling.grounded).toBe(false);
    expect(falling.verticalVelocity).toBeLessThan(0);
  });

  it("falls after walking off a cliff", () => {
    const player = groundedPlayer({ y: 5 + PLAYER_EYE_HEIGHT, yaw: 0 });
    const ground = (_x: number, z: number) => (z < 20 ? 5 : 0);

    const moved = movePlayerWithPhysics(
      player,
      input({ backward: true }),
      0.5,
      ground
    );

    expect(moved.position.z).toBeGreaterThan(20);
    expect(moved.grounded).toBe(false);
    expect(moved.position.y).toBeCloseTo(5 + PLAYER_EYE_HEIGHT);
  });

  it("does not block horizontal movement on steep terrain", () => {
    const player = groundedPlayer({ x: 8, y: 5 + PLAYER_EYE_HEIGHT, z: 16 });
    const ground = (x: number, _z: number) => (x > 8 ? 8 : 5);

    const moved = movePlayerWithPhysics(
      player,
      input({ forward: true, right: true }),
      0.1,
      ground
    );

    expect(moved.position.x).toBeGreaterThan(player.position.x);
    expect(moved.position.z).toBeLessThan(player.position.z);
  });

  it("does not treat unknown next terrain as an invisible wall", () => {
    const player = groundedPlayer({ x: 8, y: 5 + PLAYER_EYE_HEIGHT, z: 16 });
    const ground = (x: number, _z: number) => (x > 8 ? undefined : 5);

    const moved = movePlayerWithPhysics(
      player,
      input({ right: true }),
      0.1,
      ground
    );

    expect(moved.position.x).toBeGreaterThan(player.position.x);
  });

  it("does not double-jump while airborne", () => {
    const player = airbornePlayer({ y: 9, verticalVelocity: -1 });

    const moved = movePlayerWithPhysics(player, input({ jump: true }), 0.1, () => 5);

    expect(moved.verticalVelocity).toBeLessThan(player.verticalVelocity);
  });
});

function groundedPlayer(
  partial: Partial<PlayerPhysicsState["position"] & Pick<PlayerPhysicsState, "yaw">>
): PlayerPhysicsState {
  return {
    position: {
      x: partial.x ?? 8,
      y: partial.y ?? PLAYER_EYE_HEIGHT,
      z: partial.z ?? 16
    },
    yaw: partial.yaw ?? 0,
    pitch: 0,
    verticalVelocity: 0,
    grounded: true
  };
}

function airbornePlayer(
  partial: Partial<PlayerPhysicsState["position"] & Pick<PlayerPhysicsState, "verticalVelocity">>
): PlayerPhysicsState {
  return {
    position: {
      x: partial.x ?? 8,
      y: partial.y ?? 8,
      z: partial.z ?? 16
    },
    yaw: 0,
    pitch: 0,
    verticalVelocity: partial.verticalVelocity ?? 0,
    grounded: false
  };
}

function input(partial: Partial<GroundedMovementInput>): GroundedMovementInput {
  const movement: MovementInput = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    up: false,
    down: false
  };

  return {
    ...movement,
    jump: false,
    ...partial
  };
}
