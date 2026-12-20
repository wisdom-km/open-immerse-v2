# PR #291 命令记录

日期：2026-12-20（Asia/Shanghai）。实现提交 `4e3967c89b21c07eadc5e337c9390ef8d09ac11f`。基线先是 `main@1fbafed998a163930846eb0fae95f17dedca5512`。审查修复前合入 `origin/main@b4bf57ed`（#293），`pnpm-lock.yaml` 自动合并，无冲突。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`。按任务说明未跑全量 `vitest`。

## 首次交付

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/features/budget` | 0 | 4 files / 14 tests 通过。Type Errors 无。失败 0，跳过 0 |
| `corepack pnpm run typecheck` | 0 | `node tools/typecheck.mjs` |
| `corepack pnpm run typecheck:core` | 0 | G14 |
| `corepack pnpm run lint` | 0 | G2，`--max-warnings 0`。首次因 `get-budget-status.ts` 未使用的 `BudgetRefusal` 失败；删掉该 import 后重跑为 0 |
| `corepack pnpm run check:format` | 0 | G1 |
| `node tools/check-arch-graph/check.mjs` | 0 | undocumented 0，planned 11，unmapped 0，index 0 |

## 部分单价绕过金额上限的修复

合入 `origin/main` 之后，在工作区跑下面三条。未跑全量 vitest。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/features/budget` | 0 | 4 files / 16 tests 通过。新增部分单价且无次数上限时返回 `budget_cap_unset` 的 domain 与 SQLite 回归。Type Errors 无 |
| `corepack pnpm run typecheck` | 0 | `node tools/typecheck.mjs` |
| `corepack pnpm run check:deps` | 0 | no dependency violations found（658 modules，2128 dependencies cruised） |

## 结算未知金额与未定价维度次数上限

在 `9e20b3de` 之后的工作区跑下面三条。未跑全量 vitest。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/features/budget` | 0 | 4 files / 20 tests 通过。新增结算保留已知预留金额、请求数上限不覆盖未定价 token 的 domain / core / SQLite 回归。Type Errors 无 |
| `corepack pnpm run typecheck` | 0 | `node tools/typecheck.mjs` |
| `corepack pnpm run check:deps` | 0 | no dependency violations found（658 modules，2128 dependencies cruised） |

`.log` 被仓库忽略，不入库。
