# PR #296 命令记录

日期：2026-12-20（Asia/Shanghai）。AC-95 ② 模糊匹配收紧后重跑。
Node：`/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 在 PATH 前面。未跑全量 `vitest`。
已合并 `origin/main`（含 #293、#290）。`pnpm-lock.yaml` 仅保留 workspace 链接。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/features/document` | 0 | 5 files / 20 tests 通过。Type Errors 无 |
| `corepack pnpm run typecheck` | 0 | `node tools/typecheck.mjs` |
| `corepack pnpm run check:deps` | 0 | 无依赖违规 |

针对性单测输出：

```
 Test Files  5 passed (5)
      Tests  20 passed (20)
Type Errors  no errors
```
