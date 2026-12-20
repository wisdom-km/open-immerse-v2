# PR #290 命令记录

日期：2026-12-20。提交：`472383ae33c9549907e068c67e4260e298919bd7`。Node：`v22.23.4`（PATH 前置 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin`）。未跑全量 vitest。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/features/formula/test/core` | 0 | 4 files / 26 tests 通过。Type Errors 无 |
| `corepack pnpm run typecheck` | 0 | `node tools/typecheck.mjs` |
| `corepack pnpm run lint` | 0 | G2，`--max-warnings 0` |
| `corepack pnpm run check:format` | 0 | G1 |
| `node tools/check-arch-graph/check.mjs` | 0 | undocumented 0，unmapped 0 |
| `corepack pnpm run typecheck:core` | 0 | G14。任务清单未要求，合入前门禁会跑，故补记 |

完整输出见 [`commands-output.txt`](./commands-output.txt)。
