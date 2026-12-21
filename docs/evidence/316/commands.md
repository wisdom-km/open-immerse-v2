# PR #316 命令记录

测试提交是 `8e763207d3fbdf18b906b5012983fb7752310401`（`fix(desktop): restore reader scroll after returning from settings`）。本文件是其后的证据提交，没有再跑这些命令。

Node `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。没有跑全库 `pnpm test`，没有跑 `pnpm run check`。没有改 `packages/contracts/**`、`packages/features/document/**`、`apps/desktop/src/main/**`。

跑 e2e 前执行了 `corepack pnpm install --frozen-lockfile`（快照缺 `@oi/feature-parsing` 与 `@oi/feature-translation` 链接），然后在仓库根执行 `corepack pnpm --filter desktop run build`，退出码 0。

## 8e76320 同一文件内容上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/features/reader/test/ui/view-mode-empty.test.tsx packages/features/reader/test/ui/parse-degrade-copy.test.ts packages/features/reader/test/ui/parse-degrade-hint.test.tsx packages/features/reader/test/ui/view-mode-panes.test.tsx packages/features/reader/test/ui/use-reader-session.test.ts` | 0 | 5 files，17 passed |
| `corepack pnpm exec vitest run apps/desktop/test` | 0 | 52 files，327 passed |
| `corepack pnpm exec vitest run --config vitest.settings-entry.local.ts apps/desktop/test/settings-entry.test.tsx` | 0 | 1 passed。默认 include 只有 `apps/desktop/test/**/*.test.ts`，该 `.tsx` 需临时 include；临时配置未入库 |
| `corepack pnpm exec playwright test e2e/parse-degrade-hint.spec.ts e2e/reader-nav.spec.ts` | 0 | 工作目录 `apps/desktop`。10 passed（17.5s），含 `keeps the page and scroll after returning from settings` |
| `corepack pnpm run typecheck` | 0 | 无类型错误 |
| `corepack pnpm run lint` | 0 | `eslint . --max-warnings 0` |
| `corepack pnpm run check:format` | 0 | Prettier |
| `node tools/check-docs/check.mjs` | 0 | findings 0 |
| `corepack pnpm run check:commits` | 0 | `feat(reader): …` 与 `fix(desktop): …` |

这不是 Windows 真机，也不是官方 CI 的 `desktop-e2e-windows` 结果。PR #313 的 Windows 失败截图显示设置返回后页码为「第 2 / 5 页」。
