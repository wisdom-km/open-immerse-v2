import { useEffect } from "react";

export function useTermsDialogGuard(): void {
  useEffect(() => {
    const onCapture = (event: KeyboardEvent): void => {
      if (event.key !== "F6" || !termsDialogOpen()) {
        return;
      }
      event.stopPropagation();
    };
    const onBubble = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || !termsDialogOpen()) {
        return;
      }
      event.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onCapture, true);
    window.addEventListener("keydown", onBubble);
    return () => {
      window.removeEventListener("keydown", onCapture, true);
      window.removeEventListener("keydown", onBubble);
    };
  }, []);
}

function termsDialogOpen(): boolean {
  return document.querySelector("dialog[open]") !== null;
}
