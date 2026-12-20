import type { TranslationBlockStatus } from "./block-status.js";

export type VersionedBlock = Readonly<{
  version: number;
  status: TranslationBlockStatus;
}>;

export type AdoptedDisplay =
  | "current"
  | "retranslating"
  | "previous_with_failure"
  | "never_succeeded"
  | "pending";

/** 有 success 就显示最新 success；没有时显示最新版本。 */
export function pickAdoptedVersion<T extends VersionedBlock>(
  versions: readonly T[],
): T | null {
  if (versions.length === 0) {
    return null;
  }
  const successes = versions.filter((item) => item.status === "success");
  if (successes.length > 0) {
    return latest(successes);
  }
  return latest(versions);
}

export function displayForVersions(
  versions: readonly VersionedBlock[],
): AdoptedDisplay {
  if (versions.length === 0) {
    return "pending";
  }
  const newest = latest(versions);
  const shown = pickAdoptedVersion(versions);
  if (newest.status === "retranslating" && shown?.status === "success") {
    return "retranslating";
  }
  if (newest.status === "retranslating") {
    return "pending";
  }
  if (shown?.status === "success" && newest.status === "failed") {
    return "previous_with_failure";
  }
  if (shown?.status === "success") {
    return "current";
  }
  return "never_succeeded";
}

function latest<T extends VersionedBlock>(versions: readonly T[]): T {
  return versions.reduce((best, item) =>
    item.version > best.version ? item : best,
  );
}
