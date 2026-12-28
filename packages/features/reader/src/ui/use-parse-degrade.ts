import { useEffect, useState } from "react";

import { parseDegradeSentence } from "./parse-degrade-copy.js";
import type { ReaderClient } from "./reader-client.js";

export type ParseDegradeView = {
  readonly sentence: string;
  readonly ready: boolean;
  readonly configured: boolean;
};

export function useParseDegrade(client: ReaderClient): ParseDegradeView {
  const [slot, setSlot] = useState<ParseSlot>({
    client,
    sentence: "",
    ready: false,
    configured: false,
  });
  if (slot.client !== client) {
    setSlot({ client, sentence: "", ready: false, configured: false });
  }
  useEffect(() => {
    let current = true;
    void client.readParseCapabilities().then(
      (view) => {
        if (!current) {
          return;
        }
        setSlot({
          client,
          sentence: parseDegradeSentence(view),
          ready: true,
          configured: view.ok && view.state === "configured",
        });
      },
      () => {
        if (current) {
          setSlot({
            client,
            sentence: "",
            ready: true,
            configured: false,
          });
        }
      },
    );
    return () => {
      current = false;
    };
  }, [client]);
  if (slot.client !== client) {
    return { sentence: "", ready: false, configured: false };
  }
  return {
    sentence: slot.sentence,
    ready: slot.ready,
    configured: slot.configured,
  };
}

type ParseSlot = {
  readonly client: ReaderClient;
  readonly sentence: string;
  readonly ready: boolean;
  readonly configured: boolean;
};
