# 执行计划

超过 300 行，或跨模块，才复制本模板。本任务只改 `packages/features/settings/` 的非 UI 核心，但实现加测试超过 300 行，按 RULES §2 写本计划。阶段 0 契约已合入 `main@1fbafed9`。Issue #288 评论要求立即拉起阶段 1。

## 现状理解

- 已有行为：settings 能保存解析服务并把密钥写入 `secrets.bin`；`saveParseService` / `getParseServiceStatus` 已暴露。外发同意与三格式 AI 服务读写尚未实现。契约在 `egress.ts`、`ipc/settings.ts`、`ipc/settings-ai.ts`、`provider-config.ts`。
- 相关的节：PRD §3.3、AC-61 ⑦、AC-65；ARCHITECTURE §4.2 settings、§7.0 第 6 条、§8.3；DESIGN §4.2、§4.3。
- 还没做的部分：阶段 3 的设置 UI、隐私与数据页、外发同意弹窗，以及 desktop IPC 接线。本批不改 `src/ui/**`、contracts、apps。

## 计划 / 实际

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 补 `0002` 迁移：AI 用途唯一索引、外发开关与同意表 | 已加 `migrations/0002_set_ai_and_egress.sql` | 适配器测试 |
| 2 | 实现外发同意判定、询问、撤回、开关与数据去向 | 已加 domain / application / sqlite | `test/core/egress-consent.test.ts` |
| 3 | 实现三格式 AI 服务读写，密钥不回传 | 已加 save/get/status，复用 `file-secret-store` | `test/core/save-ai-service.test.ts` |
| 4 | 跑针对性单测与指定门禁 | 退出码均为 0 | `docs/evidence/294/` |

## 决策记录（Decision Log）

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 同意按服务商 + 能力 + 主机持久保存；未作答不落库 | ARCHITECTURE §7.0 第 6 条；身份是 `(vendorId, host)`；契约只有 `granted: true \| false \| null` | 2026-12-20 | 规格与审查 |
| 主机或 `sends` 变化后重新询问 | 任务要求；身份按 `(vendorId, host)` | 2026-12-20 | 任务说明 |
| 不改 UI 与 desktop 接线 | 留给阶段 3 | 2026-12-20 | 任务说明 |

## 证据链接

- [`docs/evidence/294/commands.md`](../evidence/294/commands.md)

## 自检

- [x] 影响 arch / prd 吗？不影响，不改规格。
