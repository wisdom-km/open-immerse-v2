import { useCallback, useEffect, useState } from "react";

import {
  desktopMarkdownClient,
  type MarkdownRecentEntry,
} from "./markdown-client.js";

const client = desktopMarkdownClient();

export function useMarkdownRecent(): {
  readonly items: readonly MarkdownRecentEntry[];
  readonly refresh: () => Promise<void>;
  readonly remove: (recentId: string) => void;
  readonly reveal: (recentId: string) => void;
} {
  const [items, setItems] = useState<readonly MarkdownRecentEntry[]>([]);
  const refresh = useCallback(async () => {
    setItems(await client.listRecent());
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const remove = useCallback(
    (recentId: string) => {
      void client.removeRecent(recentId).then(() => refresh());
    },
    [refresh],
  );
  const reveal = useCallback((recentId: string) => {
    void client.revealRecentInFolder(recentId);
  }, []);
  return { items, refresh, remove, reveal };
}
