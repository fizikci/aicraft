export interface DayNightState {
  phase: number;
  daylight: number;
  sunPosition: {
    x: number;
    y: number;
    z: number;
  };
}

export const DAY_SECONDS = 20 * 60;
export const NIGHT_SECONDS = 20 * 60;
export const FULL_DAY_NIGHT_SECONDS = DAY_SECONDS + NIGHT_SECONDS;

export function dayNightStateAt(
  elapsedSeconds: number,
  cycleSeconds = FULL_DAY_NIGHT_SECONDS
): DayNightState {
  const phase = positiveModulo(elapsedSeconds, cycleSeconds) / cycleSeconds;
  const angle = phase * Math.PI * 2;
  const sunY = Math.sin(angle);
  const daylight = smoothStep(-0.18, 0.35, sunY);

  return {
    phase,
    daylight,
    sunPosition: {
      x: Math.cos(angle) * 36,
      y: sunY * 42,
      z: Math.sin(angle + Math.PI * 0.18) * 28
    }
  };
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

function smoothStep(edge0: number, edge1: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
