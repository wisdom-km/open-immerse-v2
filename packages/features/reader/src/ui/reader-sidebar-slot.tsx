import {
  useEffect,
  useRef,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";

import { SIDEBAR_REGION_LABEL } from "./copy.js";
import { SIDEBAR_WIDTH_PX } from "./use-reader-available-width.js";

export function ReaderSidebarSlot(props: {
  readonly open: boolean;
  readonly overlay: boolean;
  readonly content: ReactNode;
  readonly onClose: () => void;
  readonly toggleRef: RefObject<HTMLButtonElement | null>;
}): ReactElement | null {
  const panelRef = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (props.open) {
      wasOpen.current = true;
      panelRef.current?.focus();
      return;
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      props.toggleRef.current?.focus();
    }
  }, [props.open, props.toggleRef]);
  useEffect(() => {
    if (!props.open || !props.overlay) {
      return;
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") {
        return;
      }
      event.preventDefault();
      props.onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [props.open, props.overlay, props.onClose]);
  if (!props.open) {
    return null;
  }
  return (
    <aside
      ref={panelRef}
      className={
        props.overlay
          ? "oi-reader-side oi-reader-side-overlay"
          : "oi-reader-side"
      }
      data-reader-region="sidebar"
      data-sidebar-mode={props.overlay ? "overlay" : "dock"}
      aria-label={SIDEBAR_REGION_LABEL}
      tabIndex={-1}
      style={panelStyle(props.overlay)}
    >
      {props.content}
    </aside>
  );
}

function panelStyle(overlay: boolean): CSSProperties {
  const docked: CSSProperties = {
    boxSizing: "border-box",
    width: SIDEBAR_WIDTH_PX,
    flex: `0 0 ${String(SIDEBAR_WIDTH_PX)}px`,
    minWidth: SIDEBAR_WIDTH_PX,
    maxWidth: SIDEBAR_WIDTH_PX,
    overflow: "auto",
    borderLeft: "1px solid var(--oi-reader-line, CanvasText)",
    background: "var(--oi-reader-surface, Canvas)",
    color: "var(--oi-reader-ink, CanvasText)",
  };
  if (!overlay) {
    return docked;
  }
  return {
    ...docked,
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    zIndex: 2,
  };
}
