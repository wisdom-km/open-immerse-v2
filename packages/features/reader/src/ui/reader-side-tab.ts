export const READER_SIDE_TABS = ["notes", "qa", "terms"] as const;

export type ReaderSideTab = (typeof READER_SIDE_TABS)[number];

export type ReaderSideSlots = {
  readonly notes?: unknown;
  readonly qa?: unknown;
  readonly terms?: unknown;
};

export function availableSideTabs(
  slots: ReaderSideSlots,
): readonly ReaderSideTab[] {
  return READER_SIDE_TABS.filter((tab) => slots[tab] !== undefined);
}

export function defaultSideTab(
  available: readonly ReaderSideTab[],
): ReaderSideTab | undefined {
  if (available.includes("notes")) {
    return "notes";
  }
  return available[0];
}

export function resolveSideTab(
  requested: ReaderSideTab | undefined,
  available: readonly ReaderSideTab[],
): ReaderSideTab | undefined {
  if (requested !== undefined && available.includes(requested)) {
    return requested;
  }
  return defaultSideTab(available);
}

export function neighborSideTab(
  current: ReaderSideTab,
  available: readonly ReaderSideTab[],
  delta: -1 | 1,
): ReaderSideTab | undefined {
  if (available.length === 0) {
    return undefined;
  }
  const index = available.indexOf(current);
  const from = index < 0 ? 0 : index;
  const next = (from + delta + available.length) % available.length;
  return available[next];
}
