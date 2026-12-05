import { createHash } from "node:crypto";

import { expect, it, vi } from "vitest";

import {
  assembleDiagnosticPack,
  createExportBundle,
  packLeaks,
  revealLabelFor,
} from "../../src/index.js";

const SECRET = "oitest_parse_key_value";
const BEARER = "Authorization: Bearer oitest_token";
const TOKEN = "sk-oitest_secret";
const PAPER =
  "The synthetic paper sentence is only for this diagnostic fixture.";
const TRANSLATION = "这是夹具里的整段译文，不该出现在诊断包里。";
const PROMPT = "Synthetic prompt text that must stay out of the pack.";
const UNIX_PATH = "/home/user/paper.pdf";
const WINDOWS_PATH = "C:\\Users\\reader\\paper.pdf";

it("keeps secrets and full text out of the diagnostic pack", () => {
  const pack = assembleDiagnosticPack(
    {
      version: "0.0.0",
      platform: "linux",
      settings: "configured",
      omitted: false,
      dropped: { body: PAPER, translation: TRANSLATION, prompt: PROMPT },
      events: [
        {
          event: "pipeline.run",
          step: "parse",
          error_class: SECRET,
          duration_ms: 12,
          body: PAPER,
          path: UNIX_PATH,
        },
        {
          step: PAPER,
          error_class: BEARER,
          duration_ms: 4,
        },
        {
          step: "score",
          error_class: TOKEN,
          duration_ms: 3,
          note: WINDOWS_PATH,
        },
      ],
    },
    sha256,
  );
  const json = JSON.stringify(pack);
  expect(packLeaks(json)).toBe(false);
  for (const hidden of [
    SECRET,
    BEARER,
    TOKEN,
    PAPER,
    TRANSLATION,
    PROMPT,
    UNIX_PATH,
    WINDOWS_PATH,
  ]) {
    expect(json).not.toContain(hidden);
  }
  expect(json).toContain(sha256(PAPER));
  expect(json).toContain(sha256(TRANSLATION));
  expect(json).toContain(sha256(PROMPT));
  expect(pack.samples.body).toEqual({
    length: PAPER.length,
    sha256: sha256(PAPER),
  });
  expect(pack.counts.events).toBe(3);
  expect(pack.counts.errorCodes["[redacted]"]).toBe(3);
  expect(pack.durations).toContainEqual({
    step: "parse",
    count: 1,
    totalMs: 12,
  });
  expect(pack.settings.parseService).toBe("configured");
  expect(pack.platform).toBe("linux");
});

it("redacts a path-shaped version and leaves an empty sample without a hash", () => {
  const pack = assembleDiagnosticPack(
    {
      version: UNIX_PATH,
      platform: "haiku",
      settings: "unconfigured",
      omitted: true,
      dropped: { body: "", translation: "", prompt: "" },
      events: [],
    },
    sha256,
  );
  const json = JSON.stringify(pack);
  expect(json).not.toContain(UNIX_PATH);
  expect(pack.version).toBe("[redacted]");
  expect(pack.platform).toBe("other");
  expect(pack.samples.body).toEqual({ length: 0 });
  expect(json).not.toContain("sha256");
});

it("does not write when the save dialog is cancelled", () => {
  const write = vi.fn(() => true);
  const exportPack = createExportBundle({
    source: () => emptySource(),
    digest: sha256,
    choosePath: () => null,
    write,
  });
  expect(exportPack()).toEqual({ ok: true, value: { cancelled: true } });
  expect(write).not.toHaveBeenCalled();
});

it("returns only the file name after a redacted write", () => {
  let saved = "";
  const exportPack = createExportBundle({
    source: () => ({
      ...emptySource(),
      dropped: { body: PAPER, translation: "", prompt: "" },
      events: [{ error_class: SECRET, step: "parse", duration_ms: 1 }],
    }),
    digest: sha256,
    choosePath: () => "/tmp/oitest/open-immerse-diagnostics.json",
    write(_filePath, json) {
      saved = json;
      return true;
    },
  });
  expect(exportPack()).toEqual({
    ok: true,
    value: { fileName: "open-immerse-diagnostics.json" },
  });
  expect(saved).not.toContain(SECRET);
  expect(saved).not.toContain(PAPER);
  expect(saved).toContain(sha256(PAPER));
  expect(saved).not.toContain("/tmp/oitest");
});

it("names the reveal action without a path", () => {
  expect(revealLabelFor("darwin")).toBe("在访达中显示");
  expect(revealLabelFor("win32")).toBe("在资源管理器中显示");
  expect(revealLabelFor("linux")).toBe("在文件管理器中显示");
});

function emptySource() {
  return {
    version: "0.0.0",
    platform: "linux",
    settings: "unavailable" as const,
    omitted: false,
    dropped: { body: "", translation: "", prompt: "" },
    events: [],
  };
}

function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}
