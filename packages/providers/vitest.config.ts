import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const packageRoot = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(packageRoot, "../..");

export default defineConfig({
  root: packageRoot,
  resolve: {
    alias: {
      "@oi/kernel": path.join(repoRoot, "packages/kernel/src/index.ts"),
      "@oi/contracts": path.join(repoRoot, "packages/contracts/src/index.ts"),
      "@oi/platform-node": path.join(
        repoRoot,
        "packages/platform-node/src/index.ts",
      ),
    },
  },
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
  },
});
