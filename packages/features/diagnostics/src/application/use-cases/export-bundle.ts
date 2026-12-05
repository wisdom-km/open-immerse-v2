import type { Result } from "@oi/kernel";

import {
  assembleDiagnosticPack,
  exportFileName,
  packLeaks,
  type PackInput,
} from "../../domain/redaction-rules.js";

export type ExportOutcome =
  | { readonly cancelled: true }
  | { readonly fileName: string };

export type ExportFailure = { readonly code: "export_failed" };

export type ExportBundleDeps = {
  readonly source: () => PackInput;
  readonly digest: (text: string) => string;
  readonly choosePath: () => string | null;
  readonly write: (filePath: string, json: string) => boolean;
};

export type ExportBundle = () => Result<ExportOutcome, ExportFailure>;

export function createExportBundle(deps: ExportBundleDeps): ExportBundle {
  return () => runExport(deps);
}

function runExport(
  deps: ExportBundleDeps,
): Result<ExportOutcome, ExportFailure> {
  const chosen = deps.choosePath();
  if (chosen === null) {
    return { ok: true, value: { cancelled: true } };
  }
  const fileName = exportFileName(chosen);
  if (fileName === undefined) {
    return failed();
  }
  const json = JSON.stringify(
    assembleDiagnosticPack(deps.source(), deps.digest),
  );
  if (packLeaks(json) || !deps.write(chosen, json)) {
    return failed();
  }
  return { ok: true, value: { fileName } };
}

function failed(): Result<ExportOutcome, ExportFailure> {
  return { ok: false, error: { code: "export_failed" } };
}
