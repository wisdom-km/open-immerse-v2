import type { KeyboardEvent } from "react";

import type { DocTerm } from "@oi/contracts";

import { nextIndex } from "./keyboard.js";

export type SidebarKeyContext = {
  readonly visible: readonly DocTerm[];
  readonly selectedId: string | undefined;
  readonly openId: string | undefined;
  readonly deleting: boolean;
  readonly consent: boolean;
  readonly setSelectedId: (id: string | undefined) => void;
  readonly openDetail: (term: DocTerm) => void;
  readonly closeDetail: () => void;
  readonly onClose: () => void;
};

export function handleSidebarKey(
  event: KeyboardEvent<HTMLElement>,
  ctx: SidebarKeyContext,
): void {
  if (ctx.consent || ctx.deleting) {
    return;
  }
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    moveSelection(event.key === "ArrowDown" ? 1 : -1, ctx);
    return;
  }
  if (event.key === "Enter") {
    if (!isTermsListContainer(event.target)) {
      return;
    }
    openSelected(event, ctx);
    return;
  }
  if (event.key === "Escape" || event.key === "Backspace") {
    event.preventDefault();
    if (ctx.openId !== undefined) {
      ctx.closeDetail();
      return;
    }
    if (event.key === "Escape") {
      ctx.onClose();
    }
  }
}

function isTermsListContainer(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.matches("[data-terms-list]");
}

function openSelected(
  event: KeyboardEvent<HTMLElement>,
  ctx: SidebarKeyContext,
): void {
  const term = ctx.visible.find((item) => item.termId === ctx.selectedId);
  if (term !== undefined && ctx.openId === undefined) {
    event.preventDefault();
    ctx.openDetail(term);
  }
}

function moveSelection(delta: number, ctx: SidebarKeyContext): void {
  const current = ctx.visible.findIndex(
    (item) => item.termId === ctx.selectedId,
  );
  const start = current < 0 ? (delta > 0 ? -1 : ctx.visible.length) : current;
  const index = nextIndex(start, ctx.visible.length, delta);
  const term = ctx.visible[index];
  if (term !== undefined) {
    ctx.setSelectedId(term.termId);
    focusTermRow(term.termId);
  }
}

function focusTermRow(termId: string): void {
  const node = document.querySelector(`[data-term-id="${CSS.escape(termId)}"]`);
  if (node instanceof HTMLElement) {
    node.focus();
  }
}
