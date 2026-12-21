import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));

/** G8、G16。core 用例与工具夹具都在 Node 环境。没有 core 文件时工具夹具仍让套件非空。 */
export default defineConfig({
  resolve: {
    alias: {
      "@oi/kernel": path.join(root, "packages/kernel/src/index.ts"),
      "@oi/contracts": path.join(root, "packages/contracts/src/index.ts"),
      "@oi/platform-node": path.join(
        root,
        "packages/platform-node/src/index.ts",
      ),
      "@oi/providers": path.join(root, "packages/providers/src/index.ts"),
    },
  },
  test: {
    environment: "node",
    setupFiles: ["packages/ui-kit/test-setup/standards-mode.ts"],
    include: [
      "tools/**/*.test.ts",
      "packages/features/*/test/core/**/*.ts",
      "packages/features/*/test/adapters/**/*.ts",
      "packages/features/*/test/ui/**/*.ts",
      "packages/features/*/test/ui/**/*.tsx",
      "packages/contracts/**/*.test.ts",
      "packages/kernel/**/*.test.ts",
      "packages/platform-node/test/**/*.test.ts",
      "packages/providers/test/**/*.test.ts",
      "apps/desktop/test/**/*.test.ts",
      "packages/ui-kit/test/**/*.ts",
      "packages/ui-kit/test/**/*.tsx",
    ],
    typecheck: {
      enabled: true,
      checker: "tsc",
      include: [
        "packages/contracts/**/*.test.ts",
        "packages/kernel/**/*.test.ts",
      ],
      tsconfig: "./tsconfig.core.json",
    },
    exclude: [
      "tools/gate-fixtures/**",
      "node_modules/**",
      "**/node_modules/**",
    ],
    passWithNoTests: false,
  },
});
