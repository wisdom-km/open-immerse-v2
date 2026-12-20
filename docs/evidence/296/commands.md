# PR #296 命令记录

日期：2026-12-20（Asia/Shanghai）。实现提交：`5e5d50f764096ea937f0346cde1446841ad0182a`。
Node：`/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 在 PATH 前面。未跑全量 `vitest`。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/features/document` | 0 | 5 files / 18 tests 通过。Type Errors 无 |
| `corepack pnpm run typecheck` | 0 | `node tools/typecheck.mjs` |
| `corepack pnpm run lint` | 0 | G2，`--max-warnings 0` |
| `corepack pnpm run check:format` | 0 | G1。All matched files use Prettier code style |
| `node tools/check-arch-graph/check.mjs` | 0 | undocumented 0，unmapped 0 |

针对性单测输出：

```
 Test Files  5 passed (5)
      Tests  18 passed (18)
Type Errors  no errors
```
