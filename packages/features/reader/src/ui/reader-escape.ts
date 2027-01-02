import { useEffect } from "react";

export function useReaderEscape(input: {
  readonly toolbarOpen: boolean;
  readonly sidebarOpen: boolean;
  readonly dismissToolbar: () => void;
  readonly closeSidebar: () => void;
}): void {
  const toolbarOpen = input.toolbarOpen;
  const sidebarOpen = input.sidebarOpen;
  const dismissToolbar = input.dismissToolbar;
  const closeSidebar = input.closeSidebar;
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.key !== "Escape") {
        return;
      }
      if (composing(event) || dialogOpen()) {
        return;
      }
      if (toolbarOpen) {
        event.preventDefault();
        dismissToolbar();
        return;
      }
      if (!sidebarOpen) {
        return;
      }
      if (typingTarget(event.target)) {
        return;
      }
      if (returnFromDetail()) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      closeSidebar();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [closeSidebar, dismissToolbar, sidebarOpen, toolbarOpen]);
}

function composing(event: KeyboardEvent): boolean {
  return event.isComposing || event.key === "Process";
}

function dialogOpen(): boolean {
  return (
    document.querySelector("dialog[open]") !== null ||
    document.querySelector('[role="dialog"][aria-modal="true"]') !== null
  );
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

function returnFromDetail(): boolean {
  const sidebar = document.querySelector("[data-reader-region='sidebar']");
  if (sidebar === null) {
    return false;
  }
  const buttons = sidebar.querySelectorAll("button");
  for (const node of buttons) {
    if (node instanceof HTMLButtonElement && node.textContent === "全部术语") {
      node.click();
      return true;
    }
  }
  return false;
}
