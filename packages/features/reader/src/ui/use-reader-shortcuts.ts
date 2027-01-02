import { useEffect } from "react";

export function useReaderShortcuts(input: {
  readonly enabled: boolean;
  readonly onWriteNote?: (() => void) | undefined;
  readonly onAskAi?: (() => void) | undefined;
}): void {
  const enabled = input.enabled;
  const onWriteNote = input.onWriteNote;
  const onAskAi = input.onAskAi;
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const onKey = (event: KeyboardEvent): void => {
      if (
        !(event.ctrlKey || event.metaKey) ||
        !event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "n" && onWriteNote !== undefined) {
        event.preventDefault();
        onWriteNote();
        return;
      }
      if (key === "a" && onAskAi !== undefined) {
        event.preventDefault();
        onAskAi();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [enabled, onAskAi, onWriteNote]);
}
