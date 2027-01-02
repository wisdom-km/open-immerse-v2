import type { ReactNode } from "react";

export function sidebarEnabledFrom(input: {
  readonly onToggleSidebar?: (() => void) | undefined;
  readonly notes?: ReactNode;
  readonly qa?: ReactNode;
  readonly terms?: ReactNode;
  readonly sidebarContent?: ReactNode;
  readonly renderSidebar?: (() => ReactNode) | undefined;
}): boolean {
  return (
    input.onToggleSidebar !== undefined ||
    input.notes !== undefined ||
    input.qa !== undefined ||
    input.terms !== undefined ||
    input.sidebarContent !== undefined ||
    input.renderSidebar !== undefined
  );
}
