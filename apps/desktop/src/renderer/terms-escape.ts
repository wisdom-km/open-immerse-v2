import { useEffect } from "react";

import { dialogOpen } from "./modal-dialog.js";

export function useTermsEscape(input: {
  readonly settingsOpen: boolean;
  readonly sidebarOpen: boolean;
  readonly closeSidebar: () => void;
}): void {
  const settingsOpen = input.settingsOpen;
  const sidebarOpen = input.sidebarOpen;
  const closeSidebar = input.closeSidebar;
  useEffect(() => {
    const onCapture = (event: KeyboardEvent): void => {
      if (
        event.defaultPrevented ||
        event.key !== "Escape" ||
        settingsOpen ||
        !sidebarOpen
      ) {
        return;
      }
      if (dialogOpen()) {
        return;
      }
      if (composing(event) || typingTarget(event.target)) {
        return;
      }
      if (selectionToolbarOpen()) {
        return;
      }
      if (returnFromDetail()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      closeSidebar();
    };
    const onDocumentBubble = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || settingsOpen || !sidebarOpen) {
        return;
      }
      if (composing(event) || typingTarget(event.target)) {
        event.stopPropagation();
      }
    };
    window.addEventListener("keydown", onCapture, true);
    document.addEventListener("keydown", onDocumentBubble);
    return () => {
      window.removeEventListener("keydown", onCapture, true);
      document.removeEventListener("keydown", onDocumentBubble);
    };
  }, [closeSidebar, settingsOpen, sidebarOpen]);
}

function composing(event: KeyboardEvent): boolean {
  return event.isComposing || event.key === "Process";
}

function typingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function selectionToolbarOpen(): boolean {
  return document.querySelector("[data-reader-selection-toolbar]") !== null;
}

function returnFromDetail(): boolean {
  const buttons = document.querySelectorAll("aside[aria-label='术语'] button");
  for (const node of buttons) {
    if (node instanceof HTMLButtonElement && node.textContent === "全部术语") {
      node.click();
      return true;
    }
  }
  return false;
}
