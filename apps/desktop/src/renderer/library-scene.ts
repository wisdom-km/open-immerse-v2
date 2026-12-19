import { openFileEvent } from "./shell-events.js";

export function selectedTitle(): string {
  const cell = document.querySelector("tr[aria-selected='true'] td");
  return cell?.textContent ?? "";
}

export function focusLibrary(): void {
  const library = document.querySelector(".library");
  if (!(library instanceof HTMLElement)) {
    return;
  }
  library.tabIndex = -1;
  library.focus();
}

export function blockLibraryInput(blocked: boolean): () => void {
  if (!blocked) {
    return () => undefined;
  }
  const stop = (event: Event) => {
    event.stopImmediatePropagation();
  };
  window.addEventListener(openFileEvent, stop, true);
  window.addEventListener("dragenter", stop, true);
  window.addEventListener("drop", stop, true);
  window.addEventListener("dragover", stop, true);
  return () => {
    window.removeEventListener(openFileEvent, stop, true);
    window.removeEventListener("dragenter", stop, true);
    window.removeEventListener("drop", stop, true);
    window.removeEventListener("dragover", stop, true);
  };
}
