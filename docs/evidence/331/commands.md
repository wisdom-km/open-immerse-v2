# 命令日志

PR #331。实现与计划提交 tip `a1a3a04d41119bfcebc818a7ef44ce1b225d4368`。基线 `main@1e0d6a8848ce2e45e09a3284446c962ec5b42be3`。本文件在开 PR 之后写入，不改变上述 tip 上已跑过的命令结果。

执行前核对：`.nvmrc` 是 `22.23.4`。启动时默认 `node` 曾是 `/exec-daemon/node`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`。`which node` 是 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`。`corepack pnpm --version` 打印 `10.34.9`。

## check

argv：`corepack pnpm run check`

在 `a1a3a04` 上退出码 0。G4 打印既有提示：`library-wiring.ts` 与 `view-menu-gate.ts` 各 604 行。G12 打印 `756 non-generated lines`。随后 `codegen` 无未提交 diff。

## 定向 vitest（contracts / preload / 命令面）

argv：`corepack pnpm exec vitest run packages/contracts/test/ipc-pdf-extract.test.ts apps/desktop/test/preload-bundle.test.ts apps/desktop/test/oi-keys.test.ts apps/desktop/test/reading-command-surface.test.ts apps/desktop/test/ipc-router.test.ts apps/desktop/test/ipc-production-assembly.test.ts`

退出码 0。Test Files 7 passed（7）。Tests 46 passed（46）。Type Errors no errors。

## 定向 vitest（preload / renderer pdf-extract / 装配 / contracts）

argv：`corepack pnpm exec vitest run apps/desktop/test/preload-bundle.test.ts apps/desktop/test/renderer/extract-bridge.test.ts apps/desktop/test/pdf-extract apps/desktop/test/composition-root-wiring.test.ts apps/desktop/test/main/reading-production-assembly.test.ts apps/desktop/test/main/reading-backend-gaps.test.ts apps/desktop/test/main/reading-page-count-restart.test.ts apps/desktop/test/main/reading-production-loop.test.ts packages/contracts/test`

退出码 0。Test Files 68 passed（68）。Tests 395 passed（395）。Type Errors no errors。

## 全仓 vitest

argv：`corepack pnpm test`

第一次退出码 1。Test Files 1 failed | 391 passed（392）。Tests 1 failed | 2096 passed | 3 skipped（2100）。Type Errors no errors。失败是 `tools/check-one-slice/slice.test.ts` 的 `still rejects scan-detect fixtures that omit the worker side (G18)`，原因 `Test timed out in 5000ms`。本 PR 没有改这个文件。

按 RULES §4 只重跑失败项。argv：`corepack pnpm exec vitest run tools/check-one-slice/slice.test.ts --test-name-pattern 'still rejects scan-detect fixtures that omit the worker side'`

退出码 0。Tests 1 passed | 9 skipped（10）。这里的 9 skipped 来自 `--test-name-pattern` 过滤，不是门禁 skip。

3 skipped 与仓库既有记录一致：未设 `GITLEAKS_BIN` 且不在 CI 时，`tools/check-secrets/leak.test.ts` 的三条 gitleaks 夹具 skip。核对 argv：`corepack pnpm exec vitest run tools/check-secrets/leak.test.ts --reporter=verbose`。退出码 0。6 passed，3 skipped。这 3 个跳过不是 G9 通过。

没有跑 Playwright e2e。`apps/desktop/e2e/isolation.spec.ts` 已把 `pdfExtract` 改为 true，待 CI。

## codegen

argv：`corepack pnpm run codegen` 随后对三份生成物 `git diff --exit-code`

退出码 0。无未提交 diff。
