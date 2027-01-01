import type { DocTerm, GlossaryEntry } from "@oi/contracts";

import { TERMS_ADD_FAILED, TERMS_UPDATE_FAILED } from "./copy.js";
import type { TermsClient } from "./terms-client.js";
import { findGlossaryEntry } from "./use-terms-session.js";

export type GlossarySaveResult =
  | { readonly kind: "blank" }
  | { readonly kind: "failed"; readonly message: string }
  | { readonly kind: "conflict"; readonly existingTarget: string }
  | { readonly kind: "saved" };

export async function saveGlossaryChange(input: {
  readonly client: TermsClient;
  readonly term: DocTerm;
  readonly glossary: readonly GlossaryEntry[];
  readonly target: string;
  readonly note: string;
  readonly updating: boolean;
}): Promise<GlossarySaveResult> {
  if (input.target.trim() === "") {
    return { kind: "blank" };
  }
  const target = input.target.trim();
  try {
    if (input.updating) {
      return await updateExisting(input, target);
    }
    return await addNew(input, target);
  } catch {
    return {
      kind: "failed",
      message: input.updating ? TERMS_UPDATE_FAILED : TERMS_ADD_FAILED,
    };
  }
}

async function updateExisting(
  input: {
    readonly client: TermsClient;
    readonly term: DocTerm;
    readonly glossary: readonly GlossaryEntry[];
    readonly note: string;
  },
  target: string,
): Promise<GlossarySaveResult> {
  const found = findGlossaryEntry(input.glossary, input.term);
  const source = found?.source ?? input.term.surface;
  const note = input.note.trim();
  const updated = await input.client.updateGlossaryEntry({
    source,
    target,
    ...(note === "" ? {} : { note }),
  });
  if (!updated.ok) {
    return { kind: "failed", message: TERMS_UPDATE_FAILED };
  }
  return { kind: "saved" };
}

async function addNew(
  input: {
    readonly client: TermsClient;
    readonly term: DocTerm;
  },
  target: string,
): Promise<GlossarySaveResult> {
  const added = await input.client.addGlossaryEntry({
    source: input.term.surface,
    target,
  });
  if (!added.ok) {
    return { kind: "failed", message: TERMS_ADD_FAILED };
  }
  if (added.value.kind === "conflict") {
    return {
      kind: "conflict",
      existingTarget: added.value.existingTarget,
    };
  }
  return { kind: "saved" };
}
