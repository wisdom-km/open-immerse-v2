# 命令日志

PR #330。实现 tip `85f83ee9f486e8e5ed80084336a4259447236e6c`。基线 `main@1e0d6a8848ce2e45e09a3284446c962ec5b42be3`。

执行前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`。`corepack pnpm --version` 打印 `10.34.9`。

## check

argv：`GATE_BASE=origin/main corepack pnpm run check`

退出码 0。format、lint、typecheck、typecheck:core、deps、core-tests、许可证、G18（1 个切片）、Conventional Commits、热点、codegen 与 `git diff --exit-code` 都过了。`check-file-size` 打印既有 `apps/desktop/src/main/library-wiring.ts` 604 行与 `view-menu-gate.ts` 604 行，不因此失败。本 PR 没有增加 `library-wiring.ts` 的行数。`check-pr-size` 打印 447 行非生成改动。没有写 `G12:`。

## 定向测试

argv：`corepack pnpm exec vitest run packages/features/ingest/test/adapters/adapters-seam.test.ts packages/features/ingest/test/adapters/sqlite-page-count-store.test.ts apps/desktop/test/main/page-count-resolver.test.ts apps/desktop/test/main/page-count-legacy-migration.test.ts apps/desktop/test/main/reading-page-count-restart.test.ts`

退出码 0。Test Files 5 passed（5）。Tests 8 passed（8）。Type Errors no errors。失败 0，跳过 0。

覆盖：ingest 适配器导出；页数 store 往返；迁移前旧表旧行在 ingest 迁移后仍可读；`schema_migrations` 记下 `0001_ing_document_page_counts.sql`；resolver 读旧行；`reading-page-count-restart.test.ts` 重启后续跑剩余页。

没有跑全仓 `corepack pnpm test`。没有跑桌面 Electron 真机。未改日志。
