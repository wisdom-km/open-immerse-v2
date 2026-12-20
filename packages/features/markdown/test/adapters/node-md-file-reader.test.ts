import { chmod, mkdir, symlink, writeFile } from "node:fs/promises";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it } from "vitest";

import { createNodeMdFileReader } from "../../src/adapters/node-md-file-reader.js";

const LIVE = { aborted: false } as const;

it("returns not_found when the file is missing", async () => {
  await withRoot(async (root) => {
    const reader = createNodeMdFileReader({ maxBytes: 64 });
    const result = await reader.readText(path.join(root, "missing.md"), LIVE);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("not_found");
    }
  });
});

it("returns permission_denied when the file cannot be opened", async () => {
  await withRoot(async (root) => {
    const filePath = path.join(root, "note.md");
    await writeFile(filePath, "secret");
    await chmod(filePath, 0);
    try {
      const reader = createNodeMdFileReader({ maxBytes: 64 });
      const result = await reader.readText(filePath, LIVE);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("permission_denied");
        expect(result.error.message).not.toContain(root);
      }
    } finally {
      await chmod(filePath, 0o644);
    }
  });
});

it("returns decode_failed when the bytes are not UTF-8", async () => {
  await withRoot(async (root) => {
    const filePath = path.join(root, "note.md");
    await writeFile(filePath, Buffer.from([0xff, 0xfe, 0x00]));
    const reader = createNodeMdFileReader({ maxBytes: 64 });
    const result = await reader.readText(filePath, LIVE);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("decode_failed");
    }
  });
});

it("returns too_large when the file exceeds the injected hard limit", async () => {
  await withRoot(async (root) => {
    const filePath = path.join(root, "note.md");
    await writeFile(filePath, "HELLO-HARD-LIMIT");
    const reader = createNodeMdFileReader({ maxBytes: 8, hardMaxBytes: 8 });
    const result = await reader.readText(filePath, LIVE);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("too_large");
      expect(result.error.message).not.toContain(root);
    }
  });
});

it("still returns a prefix when the file is over maxBytes but within the hard limit", async () => {
  await withRoot(async (root) => {
    const filePath = path.join(root, "note.md");
    await writeFile(filePath, "HELLO-TAIL");
    const reader = createNodeMdFileReader({ maxBytes: 4, hardMaxBytes: 32 });
    const result = await reader.readText(filePath, LIVE);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.text).toBe("HELL");
      expect(result.value.byteLength).toBe(10);
    }
  });
});

it("returns a prefix and the full byte length when the injected limit is smaller", async () => {
  await withRoot(async (root) => {
    const filePath = path.join(root, "note.md");
    await writeFile(filePath, "HELLO-TAIL");
    const reader = createNodeMdFileReader({ maxBytes: 4 });
    const result = await reader.readText(filePath, LIVE);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.text).toBe("HELL");
    expect(result.value.byteLength).toBe(10);
    expect(result.value.fileId.includes("/")).toBe(false);
    expect(result.value.root).toBe(root);
    expect(JSON.stringify(result.value.text)).not.toContain("TAIL");
  });
});

it("counts UTF-8 bytes when the injected limit splits a character", async () => {
  await withRoot(async (root) => {
    const filePath = path.join(root, "note.md");
    await writeFile(filePath, "你ab");
    const reader = createNodeMdFileReader({ maxBytes: 4 });
    const result = await reader.readText(filePath, LIVE);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.text).toBe("你a");
      expect(result.value.byteLength).toBe(5);
    }
  });
});

it("accepts a UTF-8 BOM", async () => {
  await withRoot(async (root) => {
    const filePath = path.join(root, "note.md");
    await writeFile(filePath, Buffer.from([0xef, 0xbb, 0xbf, 0x48, 0x69]));
    const reader = createNodeMdFileReader({ maxBytes: 64 });
    const result = await reader.readText(filePath, LIVE);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.text).toBe("Hi");
    }
  });
});

it("returns cancelled when the signal is already aborted", async () => {
  const reader = createNodeMdFileReader({ maxBytes: 8 });
  const result = await reader.readText("/missing.md", { aborted: true });
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe("cancelled");
  }
});

it("AC-35 returns outside_vault and does not read an image whose real path leaves the root", async () => {
  await withRoot(async (root) => {
    const vault = path.join(root, "vault");
    const outside = path.join(root, "outside");
    await mkdir(vault);
    await mkdir(outside);
    const target = path.join(outside, "pic.png");
    await writeFile(target, "SECRET-OUT");
    await chmod(target, 0);
    await symlink(target, path.join(vault, "pic.png"));
    try {
      const reader = createNodeMdFileReader({ maxBytes: 64 });
      const result = await reader.resolveImage(vault, "pic.png", LIVE);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("outside_vault");
      }
      expect(JSON.stringify(result)).not.toContain("SECRET-OUT");
    } finally {
      await chmod(target, 0o644);
    }
  });
});

it("returns outside_vault for a lexical escape without reading the target", async () => {
  await withRoot(async (root) => {
    const vault = path.join(root, "vault");
    await mkdir(vault);
    const target = path.join(root, "pic.png");
    await writeFile(target, "SECRET-OUT");
    await chmod(target, 0);
    try {
      const reader = createNodeMdFileReader({ maxBytes: 64 });
      const result = await reader.resolveImage(vault, "../pic.png", LIVE);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("outside_vault");
      }
    } finally {
      await chmod(target, 0o644);
    }
  });
});

it("returns the real path of an image inside the root without its bytes", async () => {
  await withRoot(async (root) => {
    const filePath = path.join(root, "pic.png");
    await writeFile(filePath, "SECRET-IN");
    await chmod(filePath, 0);
    try {
      const reader = createNodeMdFileReader({ maxBytes: 64 });
      const result = await reader.resolveImage(root, "pic.png", LIVE);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.realPath).toBe(filePath);
      }
      expect(JSON.stringify(result)).not.toContain("SECRET-IN");
    } finally {
      await chmod(filePath, 0o644);
    }
  });
});

async function withRoot(run: (root: string) => Promise<void>): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-md-read-"));
  try {
    await run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
