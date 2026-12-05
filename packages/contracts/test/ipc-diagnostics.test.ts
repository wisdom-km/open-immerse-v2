import { expect, it } from "vitest";

import { diagnosticsIpc } from "../src/index.js";

it("exposes the diagnostic commands without a filesystem path", () => {
  expect(diagnosticsIpc.map((entry) => entry.channel)).toEqual([
    "diagnostics.getState",
    "diagnostics.setDebugMode",
    "diagnostics.clearDebugLogs",
    "diagnostics.exportPack",
    "diagnostics.revealLogs",
  ]);
  for (const entry of diagnosticsIpc) {
    expect(entry.expose).toBe(true);
    const schema = JSON.stringify(entry);
    expect(schema).not.toContain("filePath");
    expect(schema).not.toContain("absolutePath");
    expect(schema).not.toContain("appData");
  }
});
