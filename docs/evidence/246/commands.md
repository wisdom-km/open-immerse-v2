# PR #246 命令记录

测试提交是 `b6c203ab2e63702d25292b6048d0db47ea05b6de`（`test(desktop): 按 R04b 锁定视图菜单形状并补 S3 缺口`）。基线 `773e32dc3e4c0580551e28cda5d0092cfd21c4d9`，tree `05a53806efc76850a3d7dd2b35a2ec1fababa750`，唯一 parent `e76bc90841e59b24355496f6947e29a97ba0a420`。本文件是其后的证据记录。核对表在 `docs/exec-plans/feature-reader-view-menu-seam-174.md` 文末「S3 异步清单核对」。

Node `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。没有跑全库 `pnpm test`，没有跑 `pnpm run check`。没有跑 `apps/desktop/native-windows/view-menu-native.test.ts`，没有跑 Playwright，没有按物理键，没有改显示设置，没有把高对比写成通过。

工作目录是仓库根。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm exec vitest run apps/desktop/test/shell.test.ts apps/desktop/test/view-menu-wiring.test.ts apps/desktop/test/view-menu-mirror.test.ts packages/features/reader/test/ui/view-mode-panes.test.tsx --reporter=verbose` | 0 | 4 个文件，23 通过，0 失败，0 跳过。Vitest 报告 Type Errors: no errors。耗时 1.32s |
| `corepack pnpm exec eslint apps/desktop/test/shell.test.ts apps/desktop/test/view-menu-wiring.test.ts apps/desktop/test/view-menu-mirror.test.ts packages/features/reader/test/ui/view-mode-panes.test.tsx --max-warnings 0` | 0 | 无警告 |
| `corepack pnpm exec prettier --check apps/desktop/test/shell.test.ts apps/desktop/test/view-menu-wiring.test.ts packages/features/reader/test/ui/view-mode-panes.test.tsx docs/approvals.md docs/exec-plans/feature-reader-view-menu-seam-174.md docs/exec-plans/feature-reader-view-modes-e2-174.md docs/exec-plans/feature-reader-nav-zoom-174.md docs/reader-chrome-clarification.md` | 0 | 格式符合 |

本批新增并通过的用例：

- `keeps a single invoke in flight when another slot is reported before the read settles`
- `does not send another invoke when submit fails and no newer slot is reported`
- `keeps plain items after original, contrast, and translation are accepted`
- `reports the same slot again when the view command repeats`

没有失败，没有重跑。这不是 Windows 高对比 PASS，也不是官方 CI 的 `desktop-e2e-windows` 结果。
