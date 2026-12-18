import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { openAppStorage } from "@oi/platform-node";
import { expect, it } from "vitest";

import * as markdownWiring from "../src/main/markdown-wiring.js";
import { createMarkdownHost } from "../src/main/markdown-wiring.js";

it("opens a markdown file, lists it without an absolute path, and stays read-only", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-md-host-"));
  const dataRoot = path.join(root, "data");
  const source = path.join(root, "notes", "paper.md");
  mkdirSync(path.dirname(source), { recursive: true });
  writeFileSync(source, "# Hello\n");
  const opened = openAppStorage({
    dataRoot,
    clock: { nowMs: () => Date.now() },
    migrations: markdownWiring.markdownMigrationSources(),
  });
  expect(opened.ok).toBe(true);
  if (!opened.ok) {
    return;
  }
  const host = createMarkdownHost(opened.value, {
    maxBytes: 1024,
    debounceMs: 20,
  });
  try {
    host.holdPick(source);
    const result = await host.openFile({ kind: "dialog" });
    expect(result.ok).toBe(true);
    const listed = host.listRecent();
    expect(listed).toEqual({
      ok: true,
      value: [
        {
          recentId: listed.ok ? listed.value[0]?.recentId : "",
          fileName: "paper.md",
          folderName: "notes",
          missing: false,
        },
      ],
    });
    expect(host.getCapabilities()).toEqual({
      ok: true,
      value: { canWrite: false },
    });
    expect(JSON.stringify(listed)).not.toContain(root);
    expect(JSON.stringify(result)).not.toContain(root);
    expect(JSON.stringify(host.lastOpened())).not.toContain(root);
    if (listed.ok) {
      const recentId = listed.value[0]?.recentId ?? "";
      const again = await host.openFile({ kind: "recent", recentId });
      expect(again.ok).toBe(true);
      expect(JSON.stringify(again)).not.toContain(root);
    }
  } finally {
    host.closeHost();
    opened.value.close();
    rmSync(root, { recursive: true, force: true });
  }
});

it("passes the size limit into the open use case", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-md-limit-"));
  const dataRoot = path.join(root, "data");
  const source = path.join(root, "notes", "long.md");
  mkdirSync(path.dirname(source), { recursive: true });
  writeFileSync(source, "abcdefghij\n");
  const opened = openAppStorage({
    dataRoot,
    clock: { nowMs: () => Date.now() },
    migrations: markdownWiring.markdownMigrationSources(),
  });
  expect(opened.ok).toBe(true);
  if (!opened.ok) {
    return;
  }
  const host = createMarkdownHost(opened.value, { maxBytes: 4, debounceMs: 1 });
  try {
    const result = await host.openFile({ kind: "dropped", path: source });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.truncated).toBe(true);
    }
  } finally {
    host.closeHost();
    opened.value.close();
    rmSync(root, { recursive: true, force: true });
  }
});

it("does not export a write entry", () => {
  const names = Object.keys(markdownWiring);
  expect(names.some((name) => name.toLowerCase().includes("write"))).toBe(
    false,
  );
});
