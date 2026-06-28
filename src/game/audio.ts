export type AudioEvent = "ambient" | "mine" | "place" | "craft";

export interface AudioSettings {
  muted: boolean;
  volume: number;
}

export interface AudioEventDispatch {
  event: AudioEvent;
  volume: number;
}

export function createAudioSettings(
  settings: Partial<AudioSettings> = {}
): AudioSettings {
  return {
    muted: settings.muted ?? false,
    volume: clampVolume(settings.volume ?? 0.45)
  };
}

export function setAudioMuted(
  settings: AudioSettings,
  muted: boolean
): AudioSettings {
  return {
    ...settings,
    muted
  };
}

export function setAudioVolume(
  settings: AudioSettings,
  volume: number
): AudioSettings {
  return {
    ...settings,
    volume: clampVolume(volume)
  };
}

export function dispatchAudioEvent(
  settings: AudioSettings,
  event: AudioEvent
): AudioEventDispatch | undefined {
  if (settings.muted || settings.volume <= 0) {
    return undefined;
  }

  return {
    event,
    volume: settings.volume
  };
}

function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) {
    return 0;
  }

  return Math.min(Math.max(volume, 0), 1);
}
