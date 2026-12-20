import { defineConfig } from "vitest/config";

/** 根 vitest include 不含 renderer 子目录；本配置只收集本模块测试。 */
export default defineConfig({
  test: {
    environment: "node",
    dir: import.meta.dirname,
    include: ["**/*.test.ts"],
  },
});
