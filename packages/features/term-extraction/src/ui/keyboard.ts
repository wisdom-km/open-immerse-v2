export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function isImeEvent(event: KeyboardEvent): boolean {
  return event.isComposing || event.key === "Process";
}

export function nextIndex(
  current: number,
  length: number,
  delta: number,
): number {
  if (length === 0) {
    return 0;
  }
  const next = current + delta;
  if (next < 0) {
    return 0;
  }
  if (next >= length) {
    return length - 1;
  }
  return next;
}
