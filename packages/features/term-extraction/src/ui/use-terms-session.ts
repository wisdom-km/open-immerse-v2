import { useEffect, useRef, useState } from "react";

import type { DocTerm, GlossaryEntry, TermsState } from "@oi/contracts";

import { normalizeTermKey } from "../pure.js";
import { TERMS_GLOSSARY_LOAD_FAILED, TERMS_LOAD_FAILED } from "./copy.js";
import type { TermsClient } from "./terms-client.js";

export type TermsSession = {
  readonly state: TermsState | undefined;
  readonly loadError: string | undefined;
  readonly glossaryError: string | undefined;
  readonly glossary: readonly GlossaryEntry[];
  readonly retranslate: boolean;
  reload: () => Promise<readonly GlossaryEntry[]>;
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
  try {
    const result = await client.get({ documentId });
    if (!result.ok) {
      return undefined;
    }
    return result.value;
  } catch {
    return undefined;
  }
}

export function useTermsSession(
  client: TermsClient,
  documentId: string,
): TermsSession {
  const [state, setState] = useState<TermsState | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | undefined>(undefined);
  const [glossaryError, setGlossaryError] = useState<string | undefined>(
    undefined,
  );
  const [glossary, setGlossary] = useState<readonly GlossaryEntry[]>([]);
  const [retranslate, setRetranslate] = useState(false);
  const startedIdle = useRef<string | undefined>(undefined);

  const readGlossary = async (): Promise<readonly GlossaryEntry[]> => {
    try {
      const listed = await client.listGlossary({ documentId });
      if (!listed.ok) {
        setGlossaryError(TERMS_GLOSSARY_LOAD_FAILED);
        return [];
      }
      setGlossaryError(undefined);
      setGlossary(listed.value);
      return listed.value;
    } catch {
      setGlossaryError(TERMS_GLOSSARY_LOAD_FAILED);
      return [];
    }
  };

  const reload = async (): Promise<readonly GlossaryEntry[]> => {
    const next = await readState(client, documentId);
    if (next === undefined) {
      setLoadError(TERMS_LOAD_FAILED);
      return [];
    }
    setLoadError(undefined);
    setState(next);
    return await readGlossary();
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
    setState(undefined);
    setGlossary([]);
    setLoadError(undefined);
    setGlossaryError(undefined);
    const boot = async (): Promise<void> => {
      const next = await readState(client, documentId);
      if (next === undefined) {
        setLoadError(TERMS_LOAD_FAILED);
        return;
      }
      setLoadError(undefined);
      setState(next);
      await readGlossary();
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
    glossaryError,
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

export function findGlossaryEntry(
  glossary: readonly GlossaryEntry[],
  term: DocTerm,
): GlossaryEntry | undefined {
  const key = normalizeTermKey(term.surface);
  return glossary.find((entry) => normalizeTermKey(entry.source) === key);
}

export function glossaryNote(
  glossary: readonly GlossaryEntry[],
  term: DocTerm,
): string {
  return findGlossaryEntry(glossary, term)?.note ?? "";
}

export function glossaryTarget(
  glossary: readonly GlossaryEntry[],
  term: DocTerm,
): string {
  const found = findGlossaryEntry(glossary, term);
  if (found !== undefined) {
    return found.target;
  }
  return term.translation ?? "";
}
