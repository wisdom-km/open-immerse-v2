# PR #245 命令记录

测试提交是 `cdda28788c9a6840d93e02865c6e751e9280fd02`（`test(desktop): 用 clickMenu 覆盖对照、原文和译文`），tree `750b1bdf573f9913e450e601027663f76dfbde13`。父提交 `28a170713bcb69285d1e0240da49342fc96bc1ab`。基线 `e76bc90841e59b24355496f6947e29a97ba0a420`，tree `911859a26919483f5c8bd61cceb8fa3704c654d5`。本文件是其后的证据提交，没有再跑这些命令。

Node `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。PATH 里默认的 v22.23.5 没有用来跑下面的命令。没有跑全库 `pnpm test`，没有跑 `pnpm run check`。没有按 Ctrl+1/2/3。没有改显示设置。没有把高对比写成通过。

快照里 Electron 的 `dist` 原先不在。跑 e2e 前执行了已锁定的 `electron@45.2.1` 的 `install.js`，退出码 0。没有新增依赖，没有改锁文件。然后在仓库根目录执行 `corepack pnpm --filter desktop run build`，退出码 0。

## cdda287 同一文件内容上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm exec eslint apps/desktop/e2e/reader-nav.spec.ts --max-warnings 0` | 0 | 无警告 |
| `corepack pnpm exec prettier --check apps/desktop/e2e/reader-nav.spec.ts docs/exec-plans/feature-reader-view-modes-e2-174.md docs/approvals.md` | 0 | 格式符合 |
| `corepack pnpm exec playwright test e2e/reader-nav.spec.ts --reporter=line` | 0 | 工作目录 `apps/desktop`。6 passed（10.0s）。新用例是第 5 条。同文件原有 5 条也通过 |

Playwright 输出里，新用例这一行是：

`[5/6] e2e/reader-nav.spec.ts:85:1 › shows the contrast right pane, the original again, and the translation empty state from the menu`

没有失败，没有重跑。这不是 Windows 高对比 PASS，也不是官方 CI 的 `desktop-e2e-windows` 结果。
