# 命令日志

PR #332。实现 tip `d194840`。计划验证记录提交 `10cc3218444d00a5456f592108b0569bb3674ce0`。基线 `main@ba4c70bae86ab88f6215551d92ff2389ccd99234`。本文件在开 PR 之后写入，不改变上述 tip 上已跑过的命令结果。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`。`corepack pnpm --version` 打印 `10.34.9`。

## 硬前置

独立 Electron 窗口，`contextIsolation: true`、`sandbox: true`、`nodeIntegration: false`。`MessageChannelMain` 把 1 MiB `Uint8Array` 从 renderer 送到 main。结果 `ok: true`，`submitPageExtract` 载荷不含 `bytes`。日志：`/opt/cursor/artifacts/messageport-sandbox-proof.log`。

## check

argv：`corepack pnpm run check`

第一次在 `0eb147f` 上退出码 1。ESLint `@typescript-eslint/unbound-method` 报 `extract-events.ts` 与 `page-image-host.ts` 把窗口方法拆出来再 `.call`。

改为在窗口对象上直接调用后，在 `d194840` 上重跑。退出码 0。G4 打印既有提示：`library-wiring.ts` 与 `view-menu-gate.ts` 各 604 行。G12 打印 `1599 non-generated lines`。随后 `codegen` 无未提交 diff。

## 定向 vitest

argv：`corepack pnpm exec vitest run apps/desktop/test/page-image-vault.test.ts apps/desktop/test/main/extract-events.test.ts apps/desktop/test/main/page-image-host.test.ts apps/desktop/test/preload-bundle.test.ts apps/desktop/test/renderer/extract-bridge.test.ts packages/contracts/test/ipc-pdf-extract.test.ts apps/desktop/test/main/reading-production-loop.test.ts apps/desktop/test/main/reading-backend-gaps.test.ts apps/desktop/test/main/reading-page-count-restart.test.ts apps/desktop/test/main/reading-production-assembly.test.ts`

在实现与 lint 修复之后退出码 0。Test Files 11 passed（11）。Tests 73 passed（73）。Type Errors no errors。

## desktop build 与 isolation e2e

argv：`corepack pnpm --filter desktop run build`

退出码 0。`apps/desktop/dist/preload/index.cjs` 含 `pdfExtract.pageImagePort`，不含 `oiExtract`。

argv：`corepack pnpm --filter desktop exec playwright test e2e/isolation.spec.ts`

退出码 0。5 passed。断言 `window` 上没有 `oiExtract`，且 `contextIsolation` / `sandbox` / `nodeIntegration` 仍为基线。
