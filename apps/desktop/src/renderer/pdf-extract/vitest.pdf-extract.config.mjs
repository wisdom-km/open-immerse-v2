import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const dir = path.dirname(fileURLToPath(import.meta.url));

/** 根 vitest include 不含 renderer 子目录；本配置只收集本模块测试。 */
export default defineConfig({
  test: {
    environment: "node",
    dir,
    include: ["**/*.test.ts"],
  },
});
