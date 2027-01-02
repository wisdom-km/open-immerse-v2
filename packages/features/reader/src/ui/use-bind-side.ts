import { useLayoutEffect, useRef } from "react";

import type { ReaderSideHandle } from "./use-reader-side.js";

export function useBindSide(
  bind: ((handle: ReaderSideHandle | undefined) => void) | undefined,
  handle: ReaderSideHandle,
): void {
  const latest = useRef(handle);
  latest.current = handle;
  useLayoutEffect(() => {
    bind?.({
      open(tab) {
        latest.current.open(tab);
      },
      close() {
        latest.current.close();
      },
      toggle() {
        latest.current.toggle();
      },
    });
    return () => {
      bind?.(undefined);
    };
  }, [bind]);
}
