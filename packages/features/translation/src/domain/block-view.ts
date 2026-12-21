import {
  displayForVersions,
  pickAdoptedVersion,
  type AdoptedDisplay,
} from "./adopted-version.js";
import type { TranslationBlockStatus } from "./block-status.js";

export type ViewVersion = Readonly<{
  version: number;
  status: TranslationBlockStatus;
  formulaDigest: string;
  markdown: string | null;
}>;

export type BlockViewProjection<T extends ViewVersion> = Readonly<{
  display: AdoptedDisplay;
  shown: T | null;
  latest: T;
  digestMismatch: boolean;
}>;

/** 摘要不一致时按 pending，不返回旧正文。 */
export function projectBlockView<T extends ViewVersion>(
  versions: readonly T[],
  currentFormulaDigest: string | undefined,
): BlockViewProjection<T> | null {
  if (versions.length === 0) {
    return null;
  }
  const latest = newest(versions);
  const adopted = pickAdoptedVersion(versions);
  const digestSource = adopted ?? latest;
  const digestMismatch =
    currentFormulaDigest === undefined ||
    digestSource.formulaDigest !== currentFormulaDigest;
  if (digestMismatch) {
    return {
      display: "pending",
      shown: null,
      latest,
      digestMismatch: true,
    };
  }
  return {
    display: displayForVersions(versions),
    shown: adopted,
    latest,
    digestMismatch: false,
  };
}

export function shouldRenderShownMarkdown(
  display: AdoptedDisplay,
  shown: ViewVersion | null,
): shown is ViewVersion & { markdown: string } {
  if (shown === null || shown.status !== "success" || shown.markdown === null) {
    return false;
  }
  return (
    display === "current" ||
    display === "retranslating" ||
    display === "previous_with_failure"
  );
}

function newest<T extends ViewVersion>(versions: readonly T[]): T {
  return versions.reduce((best, item) =>
    item.version > best.version ? item : best,
  );
}
