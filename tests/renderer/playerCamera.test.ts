import { describe, expect, it } from "vitest";

import {
  applyMouseLook,
  createDefaultPlayerCamera,
  movePlayerCamera,
  type MovementInput
} from "@/renderer/playerCamera";

describe("player camera controls", () => {
  it("moves forward in the facing direction", () => {
    const camera = createDefaultPlayerCamera();
    const input: MovementInput = {
      forward: true,
      backward: false,
      left: false,
      right: false,
      up: false,
      down: false
    };

    const moved = movePlayerCamera(camera, input, 1);

    expect(moved.position.z).toBeLessThan(camera.position.z);
    expect(moved.position.x).toBeCloseTo(camera.position.x);
  });

  it("normalizes diagonal movement speed", () => {
    const camera = createDefaultPlayerCamera();
    const forward = movePlayerCamera(camera, input({ forward: true }), 1);
    const diagonal = movePlayerCamera(
      camera,
      input({ forward: true, right: true }),
      1
    );

    expect(distance(camera.position, diagonal.position)).toBeCloseTo(
      distance(camera.position, forward.position)
    );
  });

  it("supports vertical no-clip fly movement", () => {
    const camera = createDefaultPlayerCamera();

    expect(movePlayerCamera(camera, input({ up: true }), 1).position.y).toBeGreaterThan(
      camera.position.y
    );
    expect(
      movePlayerCamera(camera, input({ down: true }), 1).position.y
    ).toBeLessThan(camera.position.y);
  });

  it("updates yaw and clamps pitch from mouse movement", () => {
    const camera = createDefaultPlayerCamera();
    const moved = applyMouseLook(camera, { movementX: 20, movementY: -2000 });

    expect(moved.yaw).toBeGreaterThan(camera.yaw);
    expect(moved.pitch).toBeGreaterThan(camera.pitch);
    expect(moved.pitch).toBeLessThanOrEqual(Math.PI / 2 - 0.01);
  });

  it("clamps extreme mouse movement events", () => {
    const camera = createDefaultPlayerCamera();
    const normal = applyMouseLook(camera, { movementX: 80, movementY: 80 });
    const extreme = applyMouseLook(camera, { movementX: 8000, movementY: 8000 });

    expect(extreme).toEqual(normal);
  });
});

function input(partial: Partial<MovementInput>): MovementInput {
  return {
    forward: false,
    backward: false,
    left: false,
    right: false,
    up: false,
    down: false,
    ...partial
  };
}

function distance(
  first: { x: number; y: number; z: number },
  second: { x: number; y: number; z: number }
): number {
  return Math.hypot(first.x - second.x, first.y - second.y, first.z - second.z);
}
