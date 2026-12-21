# PR #316 命令记录

测试提交是 `62ea9b05de21590f1f38827967bdf477a41d9802`（`fix(desktop): keep reader layout while settings are open`）。本文件是其后的证据提交，没有再跑这些命令。

Node `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。没有跑全库 `pnpm test`，没有跑 `pnpm run check`。没有改 `packages/contracts/**`、`packages/features/document/**`、`apps/desktop/src/main/**`。

跑 e2e 前执行了 `corepack pnpm install --frozen-lockfile`，然后 `corepack pnpm --filter desktop build`，退出码 0。

## 62ea9b0 同一文件内容上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm exec vitest run apps/desktop/test/reader-settings-return.test.ts packages/features/reader/test/ui/use-reader-session.test.ts` | 0 | 2 files，3 passed |
| `corepack pnpm exec vitest run --config <local tsx include> apps/desktop/test/settings-entry.test.tsx` | 0 | 1 passed。默认 include 只有 `apps/desktop/test/**/*.test.ts` |
| `corepack pnpm --filter desktop build` 后，工作目录 `apps/desktop`，`playwright test e2e/parse-degrade-hint.spec.ts e2e/reader-nav.spec.ts` | 0 | 10 passed（17.5s），含 `keeps the page and scroll after returning from settings` |
| 同一构建上的 Electron 诊断：第 3 页 → 译文 → 去设置 → 返回 | 0 | 设置打开时 `scrollTop` 仍为 938.67、`scrollHeight` 仍为 2010；返回后按钮为「转到页码，第 3 / 5 页」 |
| `corepack pnpm run typecheck` | 0 | 无类型错误 |
| `corepack pnpm run lint` | 0 | `eslint . --max-warnings 0` |
| `corepack pnpm run check:format` | 0 | Prettier |
| `corepack pnpm run check:commits` | 0 | 含 `fix(desktop): keep reader layout while settings are open` |

这不是 Windows 真机。Windows CI job 156859526418 在 `031155f9` 上的失败截图显示返回后页码为「第 2 / 5 页」。本地把译文栏 `scrollTop` 设成原文第 3 页滚动按 `scrollHeight` 比例缩放后的值 803.83，页码按钮变成「第 2 / 5 页」。
