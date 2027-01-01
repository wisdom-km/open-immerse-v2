import { useEffect } from "react";

import { modalDialogOpen } from "./modal-dialog.js";

export function useTermsDialogGuard(): void {
  useEffect(() => {
    const onCapture = (event: KeyboardEvent): void => {
      if (event.key !== "F6" || !modalDialogOpen()) {
        return;
      }
      event.stopPropagation();
    };
    const onBubble = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || !modalDialogOpen()) {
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
