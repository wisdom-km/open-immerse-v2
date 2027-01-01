# 术语侧栏 UI 切片 U1 命令记录

实现提交是 `4a70d9c707c87947113fb865c3236dc1343eb636`（`feat(term-extraction): add terms sidebar UI`）。基线 `origin/main` 是 `60f4b660110b553237ec098684e07dbf2c822e39`。本文件先随 `69bdb64fd98edb6700ac12f636a9cb28bc2d7070` 入库，再补记该 tip 上的重跑。

钉住的 Node 是 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。`corepack pnpm --version` 打印 `10.34.9`。工作目录是仓库根。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。没有写密钥。

## `4a70d9c` 上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 1 | G1 通过。G2 `eslint . --max-warnings 0` 失败：`packages/features/term-extraction/src/ui/native-dialog.tsx` 报 Parsing error，提示 `parserOptions.project` 的 TSConfig 未收录该文件。后续门禁未跑 |
| `corepack pnpm exec eslint . --max-warnings 0` | 0 | 同一工作区、同一提交上单独重跑全仓 ESLint，无输出 |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 1 feature slice(s)`。`check-pr-size: 1772 non-generated lines ("G12")`。codegen 后 `git diff --exit-code` 退出码 0 |
| `corepack pnpm exec vitest run packages/features/term-extraction/test/ui` | 0 | 3 个文件，17 个用例通过。Type Errors 无 |

第一次 `check` 的 G2 失败没有改仓库文件。同一 tip 上随后的全仓 ESLint 与第二次 `check` 通过。没有把第一次失败改记成通过。

## `69bdb64` 上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-pr-size: 1792 non-generated lines ("G12")`。codegen 完成 |
| `corepack pnpm exec vitest run packages/features/term-extraction/test/ui` | 0 | 3 个文件，17 个用例通过。Type Errors 无 |

## `ab14ab4` 上的命令

CI run `53145568657` 在 `4a7069b` 上失败：`node` job 的 G2 报 `native-dialog.tsx` 未被 TSConfig 收录；`desktop-e2e-windows` 的 `emit-reading-features.test.ts` 收到退出码 2。修正是：`term-extraction/tsconfig.json` 排除 `src/ui/**` 与 `test/ui/**`；ESLint 把本切片 UI 改走 `tsconfig.ui.json`；`emit-reading-features.mjs` 跳过 `src/ui`。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-pr-size: 1808 non-generated lines ("G12")`。codegen 后工作区干净 |
| `corepack pnpm exec vitest run packages/features/term-extraction/test/ui apps/desktop/test/emit-reading-features.test.ts` | 0 | 4 个文件，18 个用例通过。Type Errors 无 |

## `69c8dc5` 上的命令

Anvil Box QA 对 `00bc8dce` 判 FAIL 后，在同一分支修了术语表规范化匹配、IPC 失败提示、Enter 范围、冲突入口、文档切换与焦点，并补了回归单测。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 2 | G1、G2 通过。G3 `typecheck` 失败：`fake-terms-client.ts` 的 `addGlossaryEntry` 失败结果使用了 `not_found`，该命令只接受传输层错误码。后续门禁未跑 |

第一次失败没有改记成通过。随后把假客户端的加入失败改成 `handler_threw`。

## `d17bb2e` 上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 1 feature slice(s)`。`check-pr-size: 2413 non-generated lines ("G12")`。codegen 后工作区干净 |
| `corepack pnpm exec vitest run packages/features/term-extraction/test/ui apps/desktop/test/emit-reading-features.test.ts` | 0 | 5 个文件，26 个用例通过。Type Errors 无 |

## 日志

`*.log` 被仓库 `.gitignore` 忽略，不入库。完整输出留在本次 Cloud Agent 的 `/opt/cursor/artifacts/`：`pnpm-check-4a70d9c.log`、`pnpm-check-4a70d9c-rerun.log`、`term-extraction-ui-tests-4a70d9c.log`、`pnpm-check-69bdb64.log`、`term-extraction-ui-tests-69bdb64.log`、`pnpm-check-ab14ab4.log`、`ui-and-emit-tests-ab14ab4.log`、`pnpm-check-69c8dc5.log`、`pnpm-check-d17bb2e.log`、`ui-and-emit-tests-d17bb2e.log`。
