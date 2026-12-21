import type { FormulaCropRef } from "@oi/contracts";

import { checkTranslationIntegrity } from "../domain/integrity-check.js";
import {
  restoreMarkdown,
  type RestoredCrop,
} from "../domain/markdown-restore.js";
import type { ProtectedFragment } from "../domain/placeholder.js";

export type FinishedTranslation =
  | Readonly<{
      ok: true;
      markdown: string;
      crops: readonly FormulaCropRef[];
    }>
  | Readonly<{
      ok: false;
      codes: readonly string[];
    }>;

export function finishTranslation(
  placeholderText: string,
  translatedText: string,
  fragments: readonly ProtectedFragment[],
): FinishedTranslation {
  const checked = checkTranslationIntegrity(
    placeholderText,
    translatedText,
    fragments,
  );
  if (!checked.ok) {
    return { ok: false, codes: checked.codes };
  }
  const restored = restoreMarkdown(translatedText, fragments);
  const crops = toCropRefs(restored.crops);
  if (crops === undefined) {
    return { ok: false, codes: ["crop_position"] };
  }
  return { ok: true, markdown: restored.markdown, crops };
}

function toCropRefs(
  crops: readonly RestoredCrop[],
): readonly FormulaCropRef[] | undefined {
  const refs: FormulaCropRef[] = [];
  for (const crop of crops) {
    const ref = toCropRef(crop);
    if (ref === undefined) {
      return undefined;
    }
    refs.push(ref);
  }
  return refs;
}

function toCropRef(crop: RestoredCrop): FormulaCropRef | undefined {
  if (crop.kind === "crop") {
    if (crop.assetId === null || crop.assetId.length === 0) {
      return undefined;
    }
    return {
      fragmentId: crop.fragmentId,
      at: crop.at,
      display: crop.display,
      kind: "crop",
      assetId: crop.assetId as FormulaCropRef extends { assetId: infer A }
        ? A
        : never,
    };
  }
  if (crop.page === null || crop.page < 1) {
    return undefined;
  }
  return {
    fragmentId: crop.fragmentId,
    at: crop.at,
    display: crop.display,
    kind: "page_link",
    page: crop.page,
  };
}
