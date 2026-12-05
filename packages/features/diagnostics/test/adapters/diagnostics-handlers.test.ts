import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { DiagEvent, DiagLogger } from "@oi/contracts";
import { DEBUG_LOG_DIRECTORY, PRODUCT_LOG_DIRECTORY } from "@oi/kernel";
import { REDACTED, createFileLogger, guardDiagRecord } from "@oi/platform-node";
import { expect, it } from "vitest";

import {
  createDiagnosticHandlers,
  revealDebugDirectory,
} from "../../src/adapters/diagnostics-handlers.js";
import { scrubToken } from "../../src/domain/redaction-rules.js";

const SECRET = "oitest_parse_key_value";
const PAPER =
  "The synthetic paper sentence is only for this diagnostic fixture.";
const UNIX_PATH = "/home/user/paper.pdf";

it("agrees with the log guard on secret markers", () => {
  for (const sample of ["parse", SECRET, "Bearer abc", UNIX_PATH, "ok_code"]) {
    expect(scrubToken(sample)).toBe(guardedError(sample));
  }
});

it("writes a pack with no secret, paper text, or path", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-diag-pack-"));
  const product = path.join(root, PRODUCT_LOG_DIRECTORY);
  const debug = path.join(root, DEBUG_LOG_DIRECTORY);
  mkdirSync(product);
  mkdirSync(debug);
  writeFileSync(
    path.join(product, "2026-12-05.jsonl"),
    [
      JSON.stringify({
        ...pipeline(),
        error_class: SECRET,
        step: PAPER,
      }),
      PAPER,
      SECRET,
      UNIX_PATH,
    ].join("\n"),
    "utf8",
  );
  writeFileSync(path.join(debug, "2026-12-05.jsonl"), SECRET, "utf8");
  const destination = path.join(root, "open-immerse-diagnostics.json");
  const handlers = createDiagnosticHandlers({
    logger: silentLogger(),
    appDataDirectory: root,
    version: "0.0.0",
    platform: "linux",
    chooseSavePath: () => destination,
    revealDebugFolder: () => false,
    readSettings: () => "unconfigured",
  });
  const exported = await handlers.get("diagnostics.exportPack")?.({});
  expect(exported).toEqual({
    ok: true,
    value: { fileName: "open-immerse-diagnostics.json" },
  });
  const json = readFileSync(destination, "utf8");
  expect(json).not.toContain(SECRET);
  expect(json).not.toContain(PAPER);
  expect(json).not.toContain(UNIX_PATH);
  expect(json).not.toContain(root);
  expect(json).toContain(REDACTED);
});

it("deletes debug files only when deleteFiles is true", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-diag-debug-"));
  const now = Date.parse("2026-12-05T00:00:00.000Z");
  const logger = createFileLogger({
    appDataDirectory: root,
    clock: { nowMs: () => now },
  });
  const handlers = createDiagnosticHandlers({
    logger,
    appDataDirectory: root,
    version: "0.0.0",
    platform: "linux",
    chooseSavePath: () => null,
    revealDebugFolder: () => false,
    readSettings: () => "unavailable",
  });
  const setMode = handlers.get("diagnostics.setDebugMode");
  await setMode?.({ enabled: true });
  logger.log(pipeline());
  expect(debugFiles(root).length).toBe(1);
  await setMode?.({ enabled: false, deleteFiles: false });
  expect(debugFiles(root).length).toBe(1);
  await setMode?.({ enabled: true });
  await setMode?.({ enabled: false, deleteFiles: true });
  expect(debugFiles(root).length).toBe(0);
  const revealed = await handlers.get("diagnostics.revealLogs")?.({});
  expect(revealed).toEqual({
    ok: false,
    error: { code: "not_found", retryable: false },
  });
  expect(JSON.stringify(revealed)).not.toContain(root);
  const cleared = await handlers.get("diagnostics.clearDebugLogs")?.({});
  expect(cleared).toEqual({ ok: true, value: { cleared: true } });
});

it("does not create the debug directory just to reveal it", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-diag-missing-"));
  const shown: string[] = [];
  expect(revealDebugDirectory(root, (folder) => shown.push(folder))).toBe(
    false,
  );
  expect(shown).toEqual([]);
  expect(existsSync(path.join(root, DEBUG_LOG_DIRECTORY))).toBe(false);
  expect(JSON.stringify(shown)).not.toContain(root);
});

function guardedError(errorClass: string): string {
  const event = guardDiagRecord({ ...pipeline(), error_class: errorClass });
  if (event === undefined || event.event !== "pipeline.run") {
    return "rejected";
  }
  return event.error_class;
}

function pipeline(): DiagEvent {
  return {
    ts: "2026-12-05T00:00:00.000Z",
    level: "info",
    feature: "diagnostics",
    event: "pipeline.run",
    run_id: "run",
    route: "local",
    step: "parse",
    status: "ok",
    error_class: "none",
    duration_ms: 1,
  };
}

function debugFiles(root: string): readonly string[] {
  const directory = path.join(root, DEBUG_LOG_DIRECTORY);
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory);
}

function silentLogger(): DiagLogger {
  return {
    log() {
      return undefined;
    },
    setDebugMode() {
      return undefined;
    },
    clearDebugLogs() {
      return undefined;
    },
  };
}
