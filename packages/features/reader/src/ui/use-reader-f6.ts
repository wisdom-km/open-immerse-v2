import { useEffect } from "react";

const REGION_ORDER = ["toolbar", "pdf", "translation", "sidebar"] as const;

type RegionId = (typeof REGION_ORDER)[number];

export function useReaderF6(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const onKey = (event: KeyboardEvent): void => {
      if (
        event.key !== "F6" ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }
      const regions = visibleRegions();
      if (regions.length === 0) {
        return;
      }
      event.preventDefault();
      const next = nextRegion(regions, event.shiftKey);
      next?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [enabled]);
}

function visibleRegions(): HTMLElement[] {
  return REGION_ORDER.flatMap((id) => {
    const node = regionNode(id);
    return node === undefined ? [] : [node];
  });
}

function regionNode(id: RegionId): HTMLElement | undefined {
  const node = document.querySelector(`[data-reader-region="${id}"]`);
  if (!(node instanceof HTMLElement) || !regionShown(node)) {
    return undefined;
  }
  return node;
}

function regionShown(node: HTMLElement): boolean {
  if (node.closest("[inert]") !== null) {
    return false;
  }
  if (node.closest(".oi-reader-pane-hidden") !== null) {
    return false;
  }
  return true;
}

function nextRegion(
  regions: readonly HTMLElement[],
  reverse: boolean,
): HTMLElement | undefined {
  const active = document.activeElement;
  const index = regions.findIndex(
    (node) =>
      node === active || (active instanceof Node && node.contains(active)),
  );
  if (index < 0) {
    return reverse ? regions[regions.length - 1] : regions[0];
  }
  const delta = reverse ? -1 : 1;
  const next = (index + delta + regions.length) % regions.length;
  return regions[next];
}
