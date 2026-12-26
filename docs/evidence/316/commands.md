# PR #316 命令记录

测试提交是 `82f084d2fce5f533a38009a8a075f283978cf898`（`fix(reader): keep the shown page when the translation column is clipped`）。其后 `936f52a` 把根目录 `eslint.config.js`、`tsconfig.json`、`tsconfig.ui.json` 恢复成与 `main` 相同。本文件是证据提交，没有再跑这些命令。

Node `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。没有跑全库 `pnpm test`，没有跑 `pnpm run check`。没有改 `packages/contracts/**`、`packages/features/document/**`、`apps/desktop/src/main/**`。

## 82f084d 同一文件内容上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/features/reader/test/ui/use-reader-session.test.ts packages/features/reader/test/ui/reader-screen.test.tsx packages/features/reader/test/ui/view-mode-panes.test.tsx packages/features/reader/test/ui/failed-read-leave.test.tsx packages/features/reader/test/ui/use-zoom.test.tsx packages/features/reader/test/ui/page-column.test.tsx` | 0 | 6 files，51 passed |
| `corepack pnpm exec vitest run --config <local tsx include> apps/desktop/test/settings-entry.test.tsx` | 0 | 1 passed。默认 include 只有 `apps/desktop/test/**/*.test.ts` |
| `corepack pnpm --filter desktop build` | 0 | 产物含 `clientWidth <= 0 \|\| clientHeight <= 0` |
| 工作目录 `apps/desktop`，`playwright test e2e/parse-degrade-hint.spec.ts e2e/reader-nav.spec.ts` | 0 | 10 passed（21.3s），含 `keeps the page and scroll after returning from settings` |
| 同一构建上的 Electron 诊断：第 3 页 → 译文 → 把译文栏 `scrollTop` 设成 803.56 并派发 `scrollend` | 0 | 按钮仍为「转到页码，第 3 / 5 页」。译文栏 `clientWidth`/`clientHeight` 为 0 |
| 同一构建：第 3 页 → 译文 → 去设置 → 返回 | 0 | 返回后按钮为「转到页码，第 3 / 5 页」，`scrollTop` 仍为 938.67 |
| `corepack pnpm run typecheck` | 0 | 无类型错误 |
| `corepack pnpm run lint` | 0 | `eslint . --max-warnings 0` |
| `corepack pnpm run check:format` | 0 | Prettier |

这不是 Windows 真机。Windows CI job 156870901957 在 `2a2bc990` 上的失败截图：点「返回」后按钮可见文字是「第 2 / 5 页」，因此 `aria-label` 是「转到页码，第 2 / 5 页」。页码按钮仍在，译文空态仍在，设置已关闭。同一跑次的 `reader-nav`「切到原文」后截图是「第 3 / 5 页」。

本地把译文栏 `scrollTop` 设成 803.56 并派发 `scrollend` 时，旧的 `readVisible` 会得到第 2 页，按钮变成「第 2 / 5 页」。`shownPage` 只在 `packages/features/reader/src/ui/use-reader-session.ts` 的 `onScrollEnd` 里由 `setShownPage(page)` 写入。
