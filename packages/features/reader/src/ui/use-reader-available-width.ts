import { useLayoutEffect, useState, type RefObject } from "react";

export const SIDEBAR_NARROW_BELOW = 1100;
export const SIDEBAR_WIDTH_PX = 340;

export function useReaderAvailableWidth(
  rootRef: RefObject<HTMLElement | null>,
): number {
  const [width, setWidth] = useState(() => readAvailableWidth(rootRef.current));
  useLayoutEffect(() => {
    const update = (): void => {
      setWidth(readAvailableWidth(rootRef.current));
    };
    update();
    window.addEventListener("resize", update);
    const node = rootRef.current;
    const observer =
      typeof ResizeObserver === "undefined" || node === null
        ? undefined
        : new ResizeObserver(update);
    if (node !== null) {
      observer?.observe(node);
    }
    return () => {
      window.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, [rootRef]);
  return width;
}

export function sidebarIsNarrow(width: number): boolean {
  return width < SIDEBAR_NARROW_BELOW;
}

function readAvailableWidth(node: HTMLElement | null): number {
  if (node !== null && node.clientWidth > 0) {
    return node.clientWidth;
  }
  return window.innerWidth;
}
