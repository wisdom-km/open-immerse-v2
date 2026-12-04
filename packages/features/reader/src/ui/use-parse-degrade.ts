import { useEffect, useState } from "react";

import { parseDegradeSentence } from "./parse-degrade-copy.js";
import type { ReaderClient } from "./reader-client.js";

export function useParseDegrade(client: ReaderClient): string {
  const [slot, setSlot] = useState<ParseSlot>({ client, sentence: "" });
  if (slot.client !== client) {
    setSlot({ client, sentence: "" });
  }
  useEffect(() => {
    let current = true;
    void client.readParseCapabilities().then(
      (view) => {
        if (current) {
          setSlot({ client, sentence: parseDegradeSentence(view) });
        }
      },
      () => {
        if (current) setSlot({ client, sentence: "" });
      },
    );
    return () => {
      current = false;
    };
  }, [client]);
  return slot.client === client ? slot.sentence : "";
}

type ParseSlot = {
  readonly client: ReaderClient;
  readonly sentence: string;
};
