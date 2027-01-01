# 术语表入口 U3 桌面装配命令记录

实现提交是 `8c57b13ff283f5be037ebd5e8ae1e790fdeac389`（`feat(desktop): 装配术语侧栏、视图菜单与设置入口`）。基线 `origin/main` 是 `6b7c928499018b5b12019afaa4aaff042b51d720`。

钉住的 Node 是 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。`corepack pnpm --version` 打印 `10.34.9`。工作目录是仓库根。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。没有写密钥。

未提交时跑过一次 `GATE_BASE=origin/main corepack pnpm run check`，退出码 1。当时 G1–G12 已通过，`codegen` 之后的 `git diff --exit-code` 因为工作区仍有未提交改动而失败。没有把那次失败改记成通过。

## `8c57b13` 上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 0 feature slice(s)`。`check-deps` 打印 `no dependency violations found (1157 modules, 4054 dependencies cruised)`。`check-pr-size: 617 non-generated lines ("G12")`，提交说明含 `G12:`。`check-file-size` 打印既有的 `apps/desktop/src/main/library-wiring.ts: 626 lines > 600` 与 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，不因此失败。codegen 后工作区干净，随后的 `git diff --exit-code` 退出码 0 |
| `corepack pnpm exec vitest run apps/desktop/test` | 0 | 86 个文件，503 个用例通过。Type Errors 无 |

## `c49a3c2` 上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 0 feature slice(s)`。`check-deps` 0 违规。`check-pr-size: 635 non-generated lines ("G12")`。codegen 后 `git diff --exit-code` 退出码 0 |

## `9a89e06` 上的命令

CI `desktop-e2e-windows` 在 `07d6b72` 上失败：`e2e/parse-degrade-hint.spec.ts` 仍期望设置页有 2 个「保存」按钮，实际是 3 个。本提交把该断言改成 3 个保存按钮、18 行设置字段，并确认「术语抽取」表单可见。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 0 feature slice(s)`。`check-deps` 0 违规。`check-pr-size: 646 non-generated lines ("G12")`。codegen 后 `git diff --exit-code` 退出码 0 |
| `corepack pnpm --filter desktop e2e` | 0 | 37 个 Playwright 用例通过 |

## `2c76e4d` 上的命令

Anvil Box QA 对 `78776b5` 复现取消抽取无响应、宽窄窗 Esc 冲突、设置返回后侧栏状态陈旧。本提交补上 `terms.cancelExtraction`、桌面取消 handler、幂等关闭侧栏、设置页 Esc 让路、设置返回后重读 `terms.get`，以及离开 PDF 后把视图菜单报成 `none`。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 0 feature slice(s)`。`check-deps` 打印 `no dependency violations found (1162 modules, 4056 dependencies cruised)`。`check-pr-size: 3416 non-generated lines ("G12")`。codegen 后工作区干净，随后的 `git diff --exit-code` 退出码 0 |
| `corepack pnpm exec vitest run apps/desktop/test` | 0 | 86 个文件，513 个用例通过。Type Errors 无 |
| `corepack pnpm --filter desktop e2e` | 0 | 37 个 Playwright 用例通过 |

## `a3fa3bf` 上的命令

Anvil 复验确认上一轮阻塞项已修好，但 `terms-escape.ts` 与 `settings-screen.tsx` 引入了 3 处 Esc 回归。本提交把 `[role="dialog"][aria-modal="true"]` 视为打开的模态框，输入框与 IME 组词期不再截断阅读器自身 Esc，设置页撤回同意确认框按 Esc 只关确认框，并在 `cancelExtraction` 的 bridge reject 时显示「没有取消抽取」。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 0 feature slice(s)`。`check-deps` 打印 `no dependency violations found (1164 modules, 4067 dependencies cruised)`。`check-pr-size: 3816 non-generated lines ("G12")`。`check-file-size` 打印既有的 `apps/desktop/src/main/library-wiring.ts: 626 lines > 600`、`apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600` 与 `apps/desktop/test/shell.test.ts: 827 lines > 800`，不因此失败。codegen 后工作区干净，随后的 `git diff --exit-code` 退出码 0 |
| `corepack pnpm exec vitest run apps/desktop/test` | 0 | 87 个文件，516 个用例通过。Type Errors 无 |
| `corepack pnpm --filter desktop e2e` | 0 | 37 个 Playwright 用例通过 |

## `e99572a` 上的命令

Anvil 复验确认上一轮 Esc 回归已修好，但窄窗 900px 下侧栏外输入框的 Esc 仍会冒泡关闭覆盖层，且无 `aria-modal` 的翻译任务浮层与术语侧栏抢 Esc。本提交在 `document` 冒泡阶段拦住输入框与组词期 Esc，并把任意打开的 `dialog[open], [role="dialog"]` 纳入术语 Esc 让路；F6 仍只隔离模态对话框。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 0 feature slice(s)`。`check-deps` 打印 `no dependency violations found (1164 modules, 4067 dependencies cruised)`。`check-pr-size: 4042 non-generated lines ("G12")`。`check-file-size` 打印既有的 `apps/desktop/src/main/library-wiring.ts: 626 lines > 600`、`apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600` 与 `apps/desktop/test/shell.test.ts: 827 lines > 800`，不因此失败。codegen 后工作区干净，随后的 `git diff --exit-code` 退出码 0 |
| `corepack pnpm exec vitest run apps/desktop/test` | 0 | 87 个文件，524 个用例通过。Type Errors 无 |
| `corepack pnpm --filter desktop e2e` | 0 | 37 个 Playwright 用例通过 |

## 日志

`*.log` 被仓库 `.gitignore` 忽略，不入库。完整输出留在本次 Cloud Agent 的 `/opt/cursor/artifacts/`：`pnpm-check-8c57b13.log`、`desktop-tests-8c57b13.log`、`pnpm-check-c49a3c2.log`、`pnpm-check-9a89e06.log`、`desktop-e2e-9a89e06.log`、`pnpm-check-qa.log`、`desktop-tests-qa.log`、`desktop-e2e-qa.log`、`pnpm-check-esc-regression.log`、`desktop-tests-esc-regression.log`、`desktop-e2e-esc-regression.log`、`pnpm-check-esc-overlay.log`、`desktop-tests-esc-overlay.log`、`desktop-e2e-esc-overlay.log`。
