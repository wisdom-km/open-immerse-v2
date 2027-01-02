import { expect, it } from "vitest";

import { createOi } from "../src/preload/oi.generated.js";

it("lists the exposed library commands", () => {
  const oi = createOi({
    invoke: () => Promise.resolve(undefined),
    invokeDropped: () => Promise.resolve(undefined),
    subscribe: () => () => undefined,
  });
  expect(keyPaths(oi)).toEqual([
    "diagnostics.clearDebugLogs",
    "diagnostics.exportPack",
    "diagnostics.getState",
    "diagnostics.revealLogs",
    "diagnostics.setDebugMode",
    "ingest.openDocument",
    "library.bindReadingAsset",
    "library.getBibliographicRecords",
    "library.getProgressPage",
    "library.import",
    "library.importDropped",
    "library.list",
    "library.relocate",
    "library.revokeReadingAsset",
    "library.setProgressPage",
    "markdown.close",
    "markdown.getCapabilities",
    "markdown.listRecent",
    "markdown.onFileEvent",
    "markdown.openExternal",
    "markdown.openFile",
    "markdown.openFileDropped",
    "markdown.readFile",
    "markdown.removeRecent",
    "markdown.revealInFolder",
    "markdown.revealRecentInFolder",
    "notes.create",
    "notes.delete",
    "notes.exportMarkdown",
    "notes.getNotesByIds",
    "notes.list",
    "notes.reanchor",
    "notes.update",
    "parsing.getParseCapabilities",
    "pdfExtract.onExtractPage",
    "pdfExtract.submitPageExtract",
    "qa.ask",
    "qa.cancel",
    "qa.getSession",
    "qa.getSnapshot",
    "qa.listSessions",
    "qa.onAnswerDelta",
    "settings.answerEgressConsent",
    "settings.getAiServiceStatus",
    "settings.getEgressPromptEnabled",
    "settings.getParseServiceStatus",
    "settings.listEgressDestinations",
    "settings.onEgressConsentRequired",
    "settings.saveAiService",
    "settings.saveParseService",
    "settings.setEgressPromptEnabled",
    "settings.withdrawEgressConsent",
    "shell.reportViewMenu",
    "terms.addGlossaryEntry",
    "terms.answerExtractionConsent",
    "terms.cancelExtraction",
    "terms.deleteGlossaryEntry",
    "terms.get",
    "terms.listGlossary",
    "terms.onChanged",
    "terms.retry",
    "terms.updateGlossaryEntry",
    "translation.cancelDocument",
    "translation.getBlocks",
    "translation.onBlockChanged",
    "translation.onProgress",
    "translation.retranslateBlock",
    "translation.startDocument",
  ]);
  expect(keyPaths(oi)).toHaveLength(68);
  expect("notes" in oi).toBe(true);
  expect("qa" in oi).toBe(true);
  expect("terms" in oi).toBe(true);
  expect("pdfExtract" in oi).toBe(true);
  expect("invoke" in oi).toBe(false);
  expect("invokeDropped" in oi).toBe(false);
});

function keyPaths(value: unknown, prefix = ""): readonly string[] {
  if (typeof value === "function") {
    return prefix === "" ? [] : [prefix];
  }
  if (typeof value !== "object" || value === null) {
    return [];
  }
  const paths: string[] = [];
  for (const key of Object.keys(value).sort()) {
    const next = prefix === "" ? key : `${prefix}.${key}`;
    paths.push(...keyPaths(record(value)[key], next));
  }
  return paths;
}

function record(value: object): Record<string, unknown> {
  return value as Record<string, unknown>;
}
