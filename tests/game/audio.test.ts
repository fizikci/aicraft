import { describe, expect, it } from "vitest";

import {
  createAudioSettings,
  dispatchAudioEvent,
  setAudioMuted,
  setAudioVolume
} from "@/game/audio";

describe("audio settings", () => {
  it("dispatches interaction sound events at the configured volume", () => {
    const settings = createAudioSettings({ volume: 0.75 });

    expect(dispatchAudioEvent(settings, "mine")).toEqual({
      event: "mine",
      volume: 0.75
    });
  });

  it("does not dispatch audio while muted", () => {
    const settings = setAudioMuted(createAudioSettings(), true);

    expect(dispatchAudioEvent(settings, "craft")).toBeUndefined();
  });

  it("clamps volume settings", () => {
    expect(setAudioVolume(createAudioSettings(), 2).volume).toBe(1);
    expect(setAudioVolume(createAudioSettings(), -1).volume).toBe(0);
  });
});
