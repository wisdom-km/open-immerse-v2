# PR #296 命令记录

日期：2026-12-20（Asia/Shanghai）。二维水平投影分栏替换 1D `splitRuns` 后重跑。
Node：`/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 在 PATH 前面。未跑全量 `vitest`。
未改 `pnpm-lock.yaml` 与 `packages/contracts/`。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/features/document` | 0 | 5 files / 24 tests 通过。Type Errors 无 |
| `corepack pnpm run typecheck` | 0 | `node tools/typecheck.mjs` |
| `corepack pnpm run lint` | 0 | `eslint . --max-warnings 0` |
| `corepack pnpm run check:deps` | 0 | 无依赖违规 |
| `node tools/check-arch-graph/check.mjs --strict` | 0 | undocumented 0 / unmapped 0 / index 0 |

针对性单测输出：

```
 Test Files  5 passed (5)
      Tests  24 passed (24)
Type Errors  no errors
```
