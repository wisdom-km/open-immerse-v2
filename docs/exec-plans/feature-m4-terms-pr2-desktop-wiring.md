# 执行计划

超过 300 行，或跨模块，才复制本模板。本任务改 `settings` 切片、桌面主进程与 `packages/contracts` 的 `terms.*` 暴露面，按 RULES §2 写本计划。Wisdom 在本任务说明里要求直接实现并开 Draft PR，不在计划提交后停下等审查。

## 现状理解

- 已有行为：PR #337 已合入 `terms.*` 契约（`expose: false`）与 `term-extraction` 用例、SQLite 表 `tx_*`。桌面翻译两条路径注入空术语表。设置只能保存 `multimodal` 与 `translation`。`getTerms` 在 core 里只读。
- 相关的节：[PRD AC-74](../prd/06-01-09.md)、[ARCHITECTURE §7.0](../arch/07-00.md)、[§7.11](../arch/07-11.md)、[DESIGN §4.8.4a](../../DESIGN.md)。
- 还没做的部分：设置里的术语抽取服务商与密钥槽、桌面 `terms.*` 真实 handler、`tx_*` 迁移、初翻与单块重译读取真实术语表。阅读器侧栏与设置页 UI 留给 PR 3。

## 计划 / 实际

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 设置接受 `term-extraction`，独立密钥槽 `ai_term_extraction`，外发声明 `text_layer_only`，迁移 `0004` | 已做。`saveAiService` 写入 `ai_term_extraction`；声明文案「只发文字层文本」；撤回长期同意时清 `tx_always_vendors` | `packages/features/settings/test/core/save-ai-service.test.ts`、`apps/desktop/test/main/settings-ai-wiring.test.ts`、`apps/desktop/test/main/terms-wiring.test.ts` |
| 2 | 桌面装配 `tx_*` 迁移、8 条 `terms.*` handler、文字层、预算、取消与退出清理 | 已做。7 条命令 handler 加 `terms.onChanged`；`getTerms` 只读；取消返回 `declined`，长期同意返回 `idle`；不叠加全局两按钮外发框 | `apps/desktop/test/main/terms-wiring.test.ts` |
| 3 | 初翻与单块重译注入真实 `GlossaryProvider`；空表提示词逐字节一致；读取失败不降级为空表 | 已做。空表提示词与现有实现逐字节一致；命中进入初翻与单块重译；读取失败分别返回 `provider_failed` 与 `rejected` | `apps/desktop/test/main/terms-glossary-translation.test.ts` |
| 4 | `terms.*` 改为 `expose: true` 并 codegen | 已做。8 条契约 `expose: true`，preload / registry / `oi-api.d.ts` 已生成 | `packages/contracts/test/ipc-terms.test.ts`、`apps/desktop/test/reading-command-surface.test.ts` |
| 5 | 单测与 `GATE_BASE=origin/main corepack pnpm run check` | `7d87b07` 上 check 退出码 0。全量 `pnpm test` 退出码 1，失败是 G18 / G7 夹具 5000ms 超时 | `docs/evidence/feature-m4-terms-pr2-desktop-wiring/commands.md` |

## 决策记录（Decision Log）

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 术语抽取的外发检查不调用会发 `settings.onEgressConsentRequired` 的全局检查 | DESIGN §4.8.4a：三按钮确认框本身满足该能力的外发同意，不再叠加第二个对话框 | 2027-01-01 | 本任务说明与 DESIGN |
| `getAiServiceStatus` 仍只返回 `multimodal` 与 `translation` | 状态 schema 是已暴露契约；独立配置经 `saveAiService` 与按能力读取 | 2027-01-01 | 实现选择，避免改状态形状 |
| 长期同意写入 `tx_always_vendors`，并写入设置外发同意；撤回时两边都清 | 设置撤回只清 `set_egress_consents`；`TermStore` 没有删除长期同意的方法，且本 PR 不改 `term-extraction/src` | 2027-01-01 | 实现选择 |

## 证据链接

- `docs/evidence/feature-m4-terms-pr2-desktop-wiring/commands.md`

## 自检

- [x] 影响 arch / prd 吗？这次不改规格，不适用。
