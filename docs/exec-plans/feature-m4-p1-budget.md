# 执行计划

超过 300 行，或跨模块，才复制本模板。本任务只改 `packages/features/budget/`（外加本计划与证据），但是实现会超过 300 行，按 RULES §2 写本计划。用户把本任务交给实施 Agent 直接交付，不等另一次计划审查。

## 现状理解

- 已有行为：`packages/features/budget/` 是 M1 空切片，`index.ts` / `pure.ts` 导出为空。契约已有 `BudgetGate`、`BudgetRefusal`（`budget_exhausted` / `budget_cap_unset`）、`BudgetStatus`。SQLite 迁移规范在 `platform-node` 的 `readSliceMigrations`，settings / library 已有 `0001_*.sql`。
- 相关的节：PRD AC-06、AC-63、§3.3 预算行、§8.2；ARCHITECTURE §4.2 `budget`、§7.8、§8.2 `bud_`；DESIGN 译文栏 `budget_exhausted` 不进 `failureKind`；RULES §5 第 15 条、N-14。
- 还没做的部分：账本、上限、预留 / 结算 / 释放、窗口统计、SQLite `bud_*` 表。装配根与 IPC 不在本切片。占位次数类上限的具体数字仍待 Wisdom 批准（N-14），本切片不自填。

## 计划 / 实际

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 领域：上限、计价、账本、事前 `checkBudget`、窗口汇总 | 已完成 | `packages/features/budget/src/domain/` |
| 2 | 用例与 `LedgerStore` 端口；内存实现给 core 测试 | 已完成 | `src/application/`、`src/testing/memory-ledger-store.ts` |
| 3 | SQLite 适配器与 `0001_bud_ledger.sql` | 已完成 | `migrations/0001_bud_ledger.sql`、`src/adapters/` |
| 4 | 单测：零上限 / 未设限、刚好触达、超限、跨文档跨日、幂等、迁移回放 | 已完成 | `test/core/`、`test/adapters/` |
| 5 | 定向 vitest、typecheck、lint、check:format、check-arch-graph | 已完成，退出码均为 0 | `docs/evidence/291/commands.md` |

## 决策记录（Decision Log）

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 占位次数类上限不写具体数字 | §7.8 第 4 条与 N-14：批准前实现者不得自选 N | 2026-12-20 | 规格 |
| `checkBudget` 只返回 `BudgetRefusal`，不写 `failureKind` | DESIGN 译文栏：`budget_exhausted` 不进译文块 `failureKind` | 2026-12-20 | 规格 |
| 单篇 / 日 / 月上限作为金额窗口，未设为 `null` | 任务说明与 DESIGN §4.8.4a；日 / 月按 UTC | 2026-12-20 | 任务说明 |
| 契约 `ReserveRequest` 没有 `documentId`，单篇窗口只在带 `documentId` 的 `checkBudget` / 切片预留入口生效 | 本 PR 不改 `packages/contracts` | 2026-12-20 | 任务边界 |
| 估算金额为 `"unknown"` 时一律按单价未知走次数类上限；没有次数上限则 `budget_cap_unset` | §7.8 第 3、4 条。部分填写单价不能让金额上限被跳过 | 2026-12-20 | 审查阻塞项 |
| 结算金额为 `"unknown"` 且预留金额已知时保留预留金额 | 已知金额不能被洗成 `"unknown"` 后从合计中消失 | 2026-12-20 | 审查阻塞项 |
| 估算金额未知时，每个非零且单价缺失的用量维度都必须有对应次数上限 | 请求数上限管不到未定价的 token | 2026-12-20 | 审查收紧 |

## 证据链接

- `docs/evidence/291/`：`commands.md`

## 自检

- [x] 影响 arch / prd 吗？这次不改规格。
