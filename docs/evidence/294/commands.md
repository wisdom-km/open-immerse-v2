# PR #294 命令记录

日期：2026-12-20（Asia/Shanghai）。审查修复后合并 `origin/main@b4bf57e`，所在提交：`72eedc3` 之后的证据提交前先在合并 tip 上重跑。
Node：`/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 在 PATH 前面。未跑全仓 `vitest`。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/features/settings` | 0 | 10 files / 65 tests 通过。Type Errors 无 |
| `corepack pnpm run typecheck` | 0 | `node tools/typecheck.mjs` |
| `corepack pnpm run check:deps` | 0 | no dependency violations found |

审查回归覆盖：拒绝带 userinfo / query / hash 的 `baseUrl`；拒绝反斜杠主机绕过；`allowedHosts` 外主机单独记同意且不覆盖原记录；缺表时 `check` 返回 `ask`。
