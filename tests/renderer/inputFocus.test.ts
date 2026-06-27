import { describe, expect, it } from "vitest";

import { shouldHandleGameKeyboardInput } from "@/renderer/inputFocus";

describe("renderer input focus", () => {
  it("ignores game keyboard input while typing in editable controls", () => {
    expect(shouldHandleGameKeyboardInput({ tagName: "INPUT" })).toBe(false);
    expect(shouldHandleGameKeyboardInput({ tagName: "TEXTAREA" })).toBe(false);
    expect(shouldHandleGameKeyboardInput({ tagName: "SELECT" })).toBe(false);
    expect(shouldHandleGameKeyboardInput({ isContentEditable: true })).toBe(false);
  });

  it("handles game keyboard input for non-editable targets", () => {
    expect(shouldHandleGameKeyboardInput({ tagName: "CANVAS" })).toBe(true);
    expect(shouldHandleGameKeyboardInput(null)).toBe(true);
  });
});
