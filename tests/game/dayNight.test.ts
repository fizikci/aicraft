import { describe, expect, it } from "vitest";

import {
  DAY_SECONDS,
  dayNightStateAt,
  FULL_DAY_NIGHT_SECONDS,
  NIGHT_SECONDS
} from "@/game/dayNight";

describe("day night cycle", () => {
  it("uses a 20 minute day and 20 minute night", () => {
    expect(DAY_SECONDS).toBe(1200);
    expect(NIGHT_SECONDS).toBe(1200);
    expect(FULL_DAY_NIGHT_SECONDS).toBe(2400);
  });

  it("moves from daylight to night over the cycle", () => {
    const sunrise = dayNightStateAt(0);
    const midday = dayNightStateAt(DAY_SECONDS / 2);
    const midnight = dayNightStateAt(DAY_SECONDS + NIGHT_SECONDS / 2);

    expect(midday.daylight).toBeGreaterThan(0.95);
    expect(midday.sunPosition.y).toBeGreaterThan(0);
    expect(midnight.daylight).toBeLessThan(0.05);
    expect(midnight.sunPosition.y).toBeLessThan(0);
    expect(sunrise.phase).toBe(0);
  });

  it("wraps cleanly after a full cycle", () => {
    expect(dayNightStateAt(FULL_DAY_NIGHT_SECONDS).phase).toBe(0);
  });
});
