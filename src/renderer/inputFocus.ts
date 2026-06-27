export interface KeyboardTargetLike {
  tagName?: string;
  isContentEditable?: boolean;
}

const EDITABLE_TAG_NAMES = new Set(["INPUT", "TEXTAREA", "SELECT"]);

export function shouldHandleGameKeyboardInput(
  target: KeyboardTargetLike | EventTarget | null
): boolean {
  if (target === null || typeof target !== "object") {
    return true;
  }

  const candidate = target as KeyboardTargetLike;

  if (candidate.isContentEditable === true) {
    return false;
  }

  return !EDITABLE_TAG_NAMES.has(candidate.tagName ?? "");
}
