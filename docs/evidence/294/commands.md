# PR #294 命令记录

日期：2026-12-20（Asia/Shanghai）。所在提交：`cc8c5be9541183a5ecec2747bcd221d8df789d60`。
Node：`/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 在 PATH 前面。未跑全量 `vitest`。未跑 `pnpm run check`。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/features/settings/test/core packages/features/settings/test/adapters` | 0 | 8 files / 45 tests 通过。Type Errors 无 |
| `corepack pnpm run typecheck` | 0 | `node tools/typecheck.mjs` |
| `corepack pnpm run lint` | 0 | G2，`--max-warnings 0` |
| `corepack pnpm run check:format` | 0 | G1，All matched files use Prettier code style |
| `node tools/check-arch-graph/check.mjs` | 0 | undocumented 0，unmapped 0，index 0 |

完整输出见同目录 `settings-egress-commands.log`。
