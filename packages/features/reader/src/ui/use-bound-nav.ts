import { useLayoutEffect, useRef } from "react";

import type { GoToHandle } from "./go-to-page.js";

export type ZoomNav = {
  readonly zoomIn: () => void;
  readonly zoomOut: () => void;
  readonly zoomActual: () => void;
  readonly zoomFitWidth: () => void;
  readonly zoomFitPage: () => void;
};

export type ReaderNav = ZoomNav & {
  readonly back: () => void;
  readonly forward: () => void;
  readonly openGoTo: () => void;
  readonly viewOriginal: () => void;
  readonly viewContrast: () => void;
  readonly viewTranslation: () => void;
  readonly jumpToPage: (page: number) => void;
};

export type ReaderAnchorJump = {
  readonly page: number;
  readonly blockId?: string | null;
};

export type ReaderJumpHandle = {
  readonly jumpToPage: (page: number) => void;
  readonly jumpToAnchor: (anchor: ReaderAnchorJump) => void;
  readonly back: () => void;
};

type ViewNav = {
  readonly viewOriginal: () => void;
  readonly viewContrast: () => void;
  readonly viewTranslation: () => void;
};

const idleView: ViewNav = {
  viewOriginal() {
    return undefined;
  },
  viewContrast() {
    return undefined;
  },
  viewTranslation() {
    return undefined;
  },
};

type History = {
  readonly canBack: boolean;
  readonly back: () => void;
  readonly forward: () => void;
};

export function navCommands(
  nav: History,
  openGoTo: { readonly current: GoToHandle | undefined },
  zoom: ZoomNav,
  view: ViewNav = idleView,
  jumpToPage: (page: number) => void = idleJump,
): ReaderNav {
  return {
    back() {
      if (openGoTo.current?.closeOnBack() === true) return;
      if (nav.canBack) nav.back();
    },
    forward() {
      nav.forward();
    },
    openGoTo() {
      openGoTo.current?.open();
    },
    viewOriginal() {
      view.viewOriginal();
    },
    viewContrast() {
      view.viewContrast();
    },
    viewTranslation() {
      view.viewTranslation();
    },
    jumpToPage(page: number) {
      jumpToPage(page);
    },
    ...zoom,
  };
}

export function useBoundNav(
  bind: ((nav: ReaderNav | undefined) => void) | undefined,
  nav: ReaderNav,
): void {
  const latest = useRef(nav);
  latest.current = nav;
  useLayoutEffect(() => {
    bind?.({
      back() {
        latest.current.back();
      },
      forward() {
        latest.current.forward();
      },
      openGoTo() {
        latest.current.openGoTo();
      },
      viewOriginal() {
        latest.current.viewOriginal();
      },
      viewContrast() {
        latest.current.viewContrast();
      },
      viewTranslation() {
        latest.current.viewTranslation();
      },
      jumpToPage(page: number) {
        latest.current.jumpToPage(page);
      },
      zoomIn() {
        latest.current.zoomIn();
      },
      zoomOut() {
        latest.current.zoomOut();
      },
      zoomActual() {
        latest.current.zoomActual();
      },
      zoomFitWidth() {
        latest.current.zoomFitWidth();
      },
      zoomFitPage() {
        latest.current.zoomFitPage();
      },
    });
    return () => {
      bind?.(undefined);
    };
  }, [bind]);
}

export function useBoundJump(
  bind: ((handle: ReaderJumpHandle | undefined) => void) | undefined,
  handle: ReaderJumpHandle,
): void {
  const latest = useRef(handle);
  latest.current = handle;
  useLayoutEffect(() => {
    bind?.({
      jumpToPage(page: number) {
        latest.current.jumpToPage(page);
      },
      jumpToAnchor(anchor) {
        latest.current.jumpToAnchor(anchor);
      },
      back() {
        latest.current.back();
      },
    });
    return () => {
      bind?.(undefined);
    };
  }, [bind]);
}

function idleJump(): void {
  return undefined;
}
