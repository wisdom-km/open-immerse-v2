# PR #247 命令记录

测试文件内容随后提交为 `7f83d5125f1987ff3b79f61015c7487e6a29fa46`（`test(desktop): 在 beforeAll 预热 shell 导入`）。命令跑在 `git commit` 之前的工作树上；`prettier --write` 报告该测试文件未改，提交只包含当时的 `apps/desktop/test/shell.test.ts` 与 `docs/approvals.md`。本文件是其后的证据记录，没有重跑。

基线 `main` `4bde4bb78cf250cd64589dda115d2bb1ef9f6f58`。Node `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。`git rev-parse --is-shallow-repository` 为 `false`。磁盘 `/` 可用约 246G，inode 使用约 3%。没有跑全库 `pnpm test`，没有跑 `pnpm run check`。没有跑 Playwright，没有跑 Windows 原生菜单。这不是官方 `desktop-e2e-windows` 的结果。

工作目录是仓库根。这一次是首跑，不是补跑。冻结的 Vitest argv 是下面第一行，期望 1 个文件、4 个用例。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm exec vitest run apps/desktop/test/shell.test.ts --reporter=verbose` | 0 | 1 个文件，4 通过，0 失败，0 跳过。Type Errors: no errors。Duration 3.59s。该用例 58ms |
| `corepack pnpm exec prettier --write apps/desktop/test/shell.test.ts` | 0 | 文件未改 |
| `corepack pnpm exec eslint apps/desktop/test/shell.test.ts --max-warnings 0` | 0 | 无警告 |

预热发生在 `beforeAll`，用例内的导入不再进入 `importOriginal()`：

```
oi-shell-stage before-warmup 0 ticks 0 maxGap 0
oi-shell-stage mock-enter 80 ticks 0 maxGap 0
oi-shell-stage mock-after-original 505 ticks 0 maxGap 0
oi-shell-stage mock-return 505 ticks 0 maxGap 0
oi-shell-stage after-warmup 510 ticks 0 maxGap 0
oi-shell-stage before-import 0 ticks 0 maxGap 0
oi-shell-stage after-import 0 ticks 0 maxGap 0
```

`mock-enter` 只出现在用例标题打出之前。用例内 `before-import` 到 `after-import` 为 0ms。本地这段间隔约 425ms，不是 run 47282412042 attempt 2 job 144876482201 的 5910ms。没有失败，没有重跑。
