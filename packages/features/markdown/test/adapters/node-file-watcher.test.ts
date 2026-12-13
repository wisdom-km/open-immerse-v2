import { mkdtempSync, rmSync } from "node:fs";
import { rename, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout } from "node:timers/promises";

import { expect, it } from "vitest";

import { createNodeFileWatcher } from "../../src/adapters/node-file-watcher.js";
import type { WatchNotice } from "../../src/domain/watch-debounce.js";

const FILE_ID = "note";

it("reports modified when the open file is written", async () => {
  await withFile(async (filePath) => {
    const seen = await collect(filePath, async () => {
      await writeFile(filePath, "changed\n");
    });
    expect(seen.some((event) => event.change === "modified")).toBe(true);
  });
});

it("reports deleted when the open file is removed", async () => {
  await withFile(async (filePath) => {
    const seen = await collect(filePath, async () => {
      await unlink(filePath);
    });
    expect(seen.some((event) => event.change === "deleted")).toBe(true);
    expect(seen.some((event) => event.change === "renamed")).toBe(false);
  });
});

it("reports renamed when the open file is renamed in the same directory", async () => {
  await withFile(async (filePath) => {
    const seen = await collect(filePath, async () => {
      await rename(filePath, path.join(path.dirname(filePath), "other.md"));
    });
    expect(seen.some((event) => event.change === "renamed")).toBe(true);
    expect(seen.some((event) => event.change === "deleted")).toBe(false);
  });
});

it("AC-36 still reports a later modification after an atomic replace", async () => {
  await withFile(async (filePath) => {
    const seen: WatchNotice[] = [];
    const watcher = createNodeFileWatcher(() => filePath);
    watcher.watch(FILE_ID, (event) => {
      seen.push(event);
    });
    try {
      const temporary = path.join(path.dirname(filePath), "note.md.tmp");
      await writeFile(temporary, "replaced\n");
      await rename(temporary, filePath);
      await until(() => seen.some((event) => event.change === "modified"));
      seen.length = 0;
      await writeFile(filePath, "after\n");
      await until(() => seen.some((event) => event.change === "modified"));
      seen.length = 0;
      watcher.unwatch(FILE_ID);
      await writeFile(filePath, "quiet\n");
      await setTimeout(200);
      expect(seen).toEqual([]);
    } finally {
      watcher.unwatch(FILE_ID);
    }
  });
});

it("does not report a change to a different file in the directory", async () => {
  await withFile(async (filePath) => {
    const seen: WatchNotice[] = [];
    const watcher = createNodeFileWatcher(() => filePath);
    watcher.watch(FILE_ID, (event) => {
      seen.push(event);
    });
    try {
      await writeFile(path.join(path.dirname(filePath), "other.txt"), "x\n");
      await setTimeout(200);
      expect(seen).toEqual([]);
    } finally {
      watcher.unwatch(FILE_ID);
    }
  });
});

async function collect(
  filePath: string,
  change: () => Promise<void>,
): Promise<WatchNotice[]> {
  const seen: WatchNotice[] = [];
  const watcher = createNodeFileWatcher(() => filePath);
  watcher.watch(FILE_ID, (event) => {
    seen.push(event);
  });
  try {
    await change();
    await until(() => seen.length > 0);
    await setTimeout(50);
    return [...seen];
  } finally {
    watcher.unwatch(FILE_ID);
  }
}

async function until(ready: () => boolean): Promise<void> {
  const started = Date.now();
  while (!ready()) {
    if (Date.now() - started > 2000) {
      throw new Error("timed out waiting for a file event");
    }
    await setTimeout(20);
  }
}

async function withFile(
  run: (filePath: string) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-md-watch-"));
  const filePath = path.join(root, "note.md");
  await writeFile(filePath, "hello\n");
  try {
    await run(filePath);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
