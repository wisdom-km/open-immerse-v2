import { useEffect, useRef } from "react";

import {
  currentFocus,
  focusTermsTrigger,
  restoreFocus,
} from "./focus-restore.js";
import { modalDialogOpen } from "./modal-dialog.js";

export function useTermsFocusRestore(): void {
  const previous = useRef<HTMLElement | null>(null);
  const watching = useRef(false);
  useEffect(() => {
    const sync = (): void => {
      const open = termsConsentOpen();
      if (open && !watching.current) {
        watching.current = true;
        const active = currentFocus();
        previous.current =
          active !== null && !insideDialog(active) ? active : previous.current;
        return;
      }
      if (!open && watching.current) {
        watching.current = false;
        const saved = previous.current;
        previous.current = null;
        restoreFocus(saved, [focusTermsTrigger]);
        requestAnimationFrame(() => {
          restoreFocus(saved, [focusTermsTrigger]);
        });
      }
    };
    const onFocus = (event: FocusEvent): void => {
      if (
        !(event.target instanceof HTMLElement) ||
        insideDialog(event.target)
      ) {
        return;
      }
      previous.current = event.target;
    };
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    document.addEventListener("focusin", onFocus);
    sync();
    return () => {
      observer.disconnect();
      document.removeEventListener("focusin", onFocus);
    };
  }, []);
}

function termsConsentOpen(): boolean {
  if (!modalDialogOpen() && document.querySelector("dialog[open]") === null) {
    return false;
  }
  return document.getElementById("oi-terms-consent-title") !== null;
}

function insideDialog(node: HTMLElement): boolean {
  return node.closest('dialog, [role="dialog"]') !== null;
}
