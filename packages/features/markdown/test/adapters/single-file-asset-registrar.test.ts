import { chmod, mkdir, symlink, writeFile } from "node:fs/promises";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it } from "vitest";

import { createSingleFileAssetRegistrar } from "../../src/adapters/single-file-asset-registrar.js";

const LIVE = { aborted: false } as const;

it("returns an assetId for an image inside the root", async () => {
  await withRoot(async (root) => {
    const filePath = path.join(root, "pic.png");
    await writeFile(filePath, "pixels");
    await chmod(filePath, 0);
    try {
      const registrar = createSingleFileAssetRegistrar();
      const registered = await registrar.register(
        { root, realPath: filePath },
        LIVE,
      );
      expect(registered.ok).toBe(true);
      if (!registered.ok) {
        return;
      }
      expect(registered.value.assetId.includes("/")).toBe(false);
      expect(registrar.ids()).toEqual([registered.value.assetId]);
      const again = await registrar.register(
        { root, realPath: filePath },
        LIVE,
      );
      expect(again.ok && again.value.assetId).toBe(registered.value.assetId);
      expect(JSON.stringify(registered)).not.toContain("pixels");
    } finally {
      await chmod(filePath, 0o644);
    }
  });
});

it("does not register an image whose path is outside the root", async () => {
  await withRoot(async (root) => {
    const vault = path.join(root, "vault");
    const outside = path.join(root, "outside");
    await mkdir(vault);
    await mkdir(outside);
    const target = path.join(outside, "pic.png");
    await writeFile(target, "SECRET-OUT");
    await chmod(target, 0);
    try {
      const registrar = createSingleFileAssetRegistrar();
      const registered = await registrar.register(
        { root: vault, realPath: target },
        LIVE,
      );
      expect(registered.ok).toBe(false);
      if (!registered.ok) {
        expect(registered.error.code).toBe("outside_vault");
      }
      expect(registrar.ids()).toEqual([]);
    } finally {
      await chmod(target, 0o644);
    }
  });
});

it("does not register a symlink whose real path leaves the root", async () => {
  await withRoot(async (root) => {
    const vault = path.join(root, "vault");
    const outside = path.join(root, "outside");
    await mkdir(vault);
    await mkdir(outside);
    const target = path.join(outside, "pic.png");
    await writeFile(target, "SECRET-OUT");
    await chmod(target, 0);
    const link = path.join(vault, "pic.png");
    await symlink(target, link);
    try {
      const registrar = createSingleFileAssetRegistrar();
      const registered = await registrar.register(
        { root: vault, realPath: link },
        LIVE,
      );
      expect(registered.ok).toBe(false);
      if (!registered.ok) {
        expect(registered.error.code).toBe("outside_vault");
      }
      expect(registrar.ids()).toEqual([]);
      expect(JSON.stringify(registered)).not.toContain("SECRET-OUT");
    } finally {
      await chmod(target, 0o644);
    }
  });
});

async function withRoot(run: (root: string) => Promise<void>): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-md-asset-"));
  try {
    await run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
