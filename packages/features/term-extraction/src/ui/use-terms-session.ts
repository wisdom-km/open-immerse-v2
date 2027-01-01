import { useEffect, useRef, useState } from "react";

import type { DocTerm, GlossaryEntry, TermsState } from "@oi/contracts";

import { TERMS_LOAD_FAILED } from "./copy.js";
import type { TermsClient } from "./terms-client.js";

export type TermsSession = {
  readonly state: TermsState | undefined;
  readonly loadError: string | undefined;
  readonly glossary: readonly GlossaryEntry[];
  readonly retranslate: boolean;
  reload: () => Promise<void>;
  markRetranslate: () => void;
  startExtract: () => Promise<void>;
  answerConsent: (
    decision: "cancel" | "once" | "always_vendor",
  ) => Promise<void>;
};

async function readState(
  client: TermsClient,
  documentId: string,
): Promise<TermsState | undefined> {
  const result = await client.get({ documentId });
  if (!result.ok) {
    return undefined;
  }
  return result.value;
}

export function useTermsSession(
  client: TermsClient,
  documentId: string,
): TermsSession {
  const [state, setState] = useState<TermsState | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | undefined>(undefined);
  const [glossary, setGlossary] = useState<readonly GlossaryEntry[]>([]);
  const [retranslate, setRetranslate] = useState(false);
  const startedIdle = useRef<string | undefined>(undefined);

  const reload = async (): Promise<void> => {
    const next = await readState(client, documentId);
    if (next === undefined) {
      setLoadError(TERMS_LOAD_FAILED);
      return;
    }
    setLoadError(undefined);
    setState(next);
    const listed = await client.listGlossary({ documentId });
    if (listed.ok) {
      setGlossary(listed.value);
    }
  };

  const startExtract = async (): Promise<void> => {
    const retried = await client.retry({ documentId });
    if (!retried.ok) {
      await reload();
      return;
    }
    await reload();
  };

  const answerConsent = async (
    decision: "cancel" | "once" | "always_vendor",
  ): Promise<void> => {
    const answered = await client.answerExtractionConsent({
      documentId,
      decision,
    });
    if (answered.ok) {
      setState(answered.value);
    }
    await reload();
  };

  useEffect(() => {
    startedIdle.current = undefined;
    setRetranslate(false);
    const boot = async (): Promise<void> => {
      const next = await readState(client, documentId);
      if (next === undefined) {
        setLoadError(TERMS_LOAD_FAILED);
        return;
      }
      setLoadError(undefined);
      setState(next);
      const listed = await client.listGlossary({ documentId });
      if (listed.ok) {
        setGlossary(listed.value);
      }
      if (next.status === "idle" && startedIdle.current !== documentId) {
        startedIdle.current = documentId;
        await client.retry({ documentId });
        await reload();
      }
    };
    void boot();
    const stop = client.onChanged((payload) => {
      if (payload.documentId === documentId) {
        setState(payload.state);
      }
    });
    return () => {
      stop();
    };
  }, [client, documentId]);

  return {
    state,
    loadError,
    glossary,
    retranslate,
    reload,
    markRetranslate: () => {
      setRetranslate(true);
    },
    startExtract,
    answerConsent,
  };
}

export function glossaryNote(
  glossary: readonly GlossaryEntry[],
  term: DocTerm,
): string {
  const found = glossary.find((entry) => entry.source === term.surface);
  return found?.note ?? "";
}

export function glossaryTarget(
  glossary: readonly GlossaryEntry[],
  term: DocTerm,
): string {
  const found = glossary.find((entry) => entry.source === term.surface);
  if (found !== undefined) {
    return found.target;
  }
  return term.translation ?? "";
}
