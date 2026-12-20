# PR #295 命令记录

日期：2026-12-20（Asia/Shanghai）。提交 `8ddc8722cfe4d6f862acde6a44fa2021230564f8`。
Node：`/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 在 PATH 前面。按任务要求未跑全量 `vitest`。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run --config packages/providers/vitest.config.ts` | 0 | 6 files / 29 tests 通过 |
| `corepack pnpm run typecheck` | 0 | `node tools/typecheck.mjs` |
| `corepack pnpm run lint` | 0 | G2，`--max-warnings 0` |
| `corepack pnpm run check:format` | 0 | G1。首次失败 17 个文件，`prettier --write` 后重跑通过 |
| `node tools/check-arch-graph/check.mjs` | 0 | undocumented 0，unmapped 0 |

针对性 vitest 第一次失败原因：包内配置的 `include` 相对仓库根，找不到 `packages/providers/test`。把 `root` 设为包目录后通过。
AbortSignal 取消用例第一次超时：夹具在已 abort 的 signal 上未立即拒绝。补上 `aborted` 检查后通过。

CI `766696d`：`node` 与 `worker-health-windows` 在 `check:deps` 失败，92 条 `providers-boundary`。原因是规则的 `pathNot` 未包含 `packages/providers/`，包内 import 被当成越界。

修正后在 `add418245773dda1f199514c6871e071dcd89e27` 重跑：

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm run check:deps` | 0 | 无依赖违规 |
| `corepack pnpm exec vitest run tools/check-deps` | 0 | 8 files / 14 tests 通过 |
| `corepack pnpm exec vitest run --config packages/providers/vitest.config.ts` | 0 | 6 files / 29 tests 通过 |
| `corepack pnpm run typecheck` | 0 | 通过 |
| `corepack pnpm run lint` | 0 | 通过 |
| `corepack pnpm run check:format` | 0 | 通过 |
| `node tools/check-arch-graph/check.mjs` | 0 | undocumented 0，unmapped 0 |

后续批准：`redirect: "error"`、根 vitest 收集 providers 测试、流式中途超时/取消记 `timeout`。契约 `ProviderFailure` 没有 `cancelled`，取消与超时都映射为 `timeout`。

本轮命令（提交前工作区；lint 首次因夹具未使用参数失败，去掉参数后重跑）：

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm run check:deps` | 0 | 无依赖违规 |
| `corepack pnpm exec vitest run packages/providers` | 0 | 6 files / 32 tests 通过 |
| `corepack pnpm exec vitest run tools/check-deps` | 0 | 8 files / 14 tests 通过 |
| `corepack pnpm run typecheck` | 0 | 通过 |
| `corepack pnpm run lint` | 0 | 首次失败 2 个 unused vars，去掉后重跑通过 |
| `corepack pnpm run check:format` | 0 | 通过 |

CI `6d038c7`：`node` 的全量 vitest 失败于 `tools/check-arch-graph/check.test.ts`，期望 `planned 11`，实际 `planned 9`。`main@b4bf57e` 仍是 `planned 11`，其中含尚未落地的 `PV→C` 与 `PV→K`。本切片实现后这两条边已出现，金样改为 9。其余 planned 边仍是 `ADP→PV`、`MAIN→PV`、`PV→PN` 等未接线项。已 merge `origin/main`（`#293`），planned 仍为 9。

本轮命令（merge 之后、提交前工作区；按任务要求未跑全量 vitest）：

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run tools/check-arch-graph/check.test.ts` | 0 | 1 file / 8 tests 通过 |
| `corepack pnpm run check:deps` | 0 | 无依赖违规（680 modules, 2144 dependencies） |
| `corepack pnpm exec vitest run packages/providers` | 0 | 6 files / 32 tests 通过 |
| `corepack pnpm exec vitest run tools/check-deps` | 0 | 8 files / 14 tests 通过 |
| `corepack pnpm run typecheck` | 0 | 通过 |
| `corepack pnpm run lint` | 0 | 通过 |
| `corepack pnpm run check:format` | 0 | 通过 |
| `node tools/check-arch-graph/check.mjs` | 0 | undocumented 0，planned 9，unmapped 0 |

本轮按审查意见在 `e20bfbd6ae85f05dca4d1dc336d8f714af099237` 复跑针对性命令。根 `package.json` 没有 `check-arch-graph` 脚本；CI 与既有证据使用的入口是 `node tools/check-arch-graph/check.mjs`。未跑全量 vitest。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run tools/check-arch-graph/check.test.ts` | 0 | 1 file / 8 tests 通过 |
| `corepack pnpm run check-arch-graph` | 1 | `ERR_PNPM_NO_SCRIPT`，仓库没有该脚本 |
| `node tools/check-arch-graph/check.mjs` | 0 | undocumented 0，planned 9，unmapped 0 |
| `corepack pnpm run check:deps` | 0 | 无依赖违规（680 modules, 2144 dependencies） |

独立审查阻塞项：远端回显密钥进入 `vendorCode` / `requestId`；流式调用方 `break` 后预留与响应体未清理。已 merge `origin/main`（`#290`）。未改 `packages/contracts/`。merge 带入了 main 上 `#290` 的 `pnpm-lock.yaml`，本轮没有手改锁文件。未跑全量 vitest。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/providers` | 0 | 7 files / 36 tests 通过 |
| `corepack pnpm run typecheck` | 0 | 通过 |
| `corepack pnpm run lint` | 0 | 通过 |
| `corepack pnpm run check:deps` | 0 | 无依赖违规（699 modules, 2194 dependencies） |
| `node tools/check-arch-graph/check.mjs --strict` | 0 | undocumented 0，planned 9，unmapped 0 |
