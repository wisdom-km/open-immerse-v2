import { useEffect } from "react";

import { modalDialogOpen } from "./modal-dialog.js";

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
      if (event.key !== "Escape" || settingsOpen || !sidebarOpen) {
        return;
      }
      if (modalDialogOpen()) {
        return;
      }
      if (composing(event) || typingTarget(event.target)) {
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
    const onSidebarBubble = (event: Event): void => {
      if (!(event instanceof KeyboardEvent)) {
        return;
      }
      if (event.key !== "Escape" || settingsOpen || !sidebarOpen) {
        return;
      }
      if (modalDialogOpen()) {
        return;
      }
      if (composing(event) || typingTarget(event.target)) {
        event.stopPropagation();
      }
    };
    window.addEventListener("keydown", onCapture, true);
    const sidebar = sidebarOpen ? sidebarNode() : null;
    sidebar?.addEventListener("keydown", onSidebarBubble);
    return () => {
      window.removeEventListener("keydown", onCapture, true);
      sidebar?.removeEventListener("keydown", onSidebarBubble);
    };
  }, [closeSidebar, settingsOpen, sidebarOpen]);
}

function sidebarNode(): HTMLElement | null {
  const node = document.querySelector("[data-reader-region='sidebar']");
  return node instanceof HTMLElement ? node : null;
}

function composing(event: KeyboardEvent): boolean {
  return event.isComposing || event.key === "Process";
}

function typingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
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
