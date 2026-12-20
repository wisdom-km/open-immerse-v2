# 执行计划

超过 300 行，或跨模块，才复制本模板。本任务只改 `packages/features/document/`（以及本计划与证据），但是新建切片且预计超过 300 行，按 RULES §2 写本计划。Wisdom 2026-12-20 的阶段 1 任务说明授权本切片实现。C0 规格与契约已合入 `main@1fbafed`（PR #289）。批准记录见 [docs/approvals.md](../approvals.md) 2026-12-20 19:31 行；该行批准的是阶段 0，不是本实现 PR 的合入。

## 现状理解

- 已有行为：`packages/contracts/src/route.ts` 已有 `WholePageRecognition`、`PageTextLayerExtract`、`BboxAlignResult`。`packages/features/document/` 尚不存在。`parsing` 已有文字层扫描判定。文献库用切片自己的 `migrations/` 与 SQLite adapters。
- 相关的节：PRD AC-95、§3.5、§8.2；ARCHITECTURE §3.1、§4.2 `document`、§7.12「版面关掉时的整页坐标」、§8.1、§8.2 `doc_` 前缀；RULES §1.1、§8。
- 还没做的部分：稳定 `blockId`、采用版块、`bbox-align`、`doc_*` 读写。本批不做 desktop 装配、IPC、`ingest` 编排、翻译与公式核对。

## 计划 / 实际

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 建立 `@oi/feature-document` 包骨架（`package.json`、`tsconfig.json`、`src/`、`migrations/`、`test/`） | 已建包。`pnpm-lock.yaml` 只增加该 workspace importer，无新外部包 | `packages/features/document/` |
| 2 | `domain/block-id.ts`：由页码、种类、规范化正文或公式、量化框生成确定性 `blockId` | 已实现；忽略服务商传入的块号 | `test/core/block-id.test.ts` |
| 3 | `domain/bbox-align.ts`：文字层字形匹配与框校准；双栏、跨行、公式、无文字层回退 | 已实现；契约结果外另给 confidence 与 fallback | `test/core/bbox-align.test.ts` |
| 4 | 采用版块用例与 `doc_*` SQLite 适配器，按 `documentId` 幂等读写 | 已实现 `doc_adopted_pages` / `doc_adopted_blocks` | `test/adapters/sqlite-document-repository.test.ts` |
| 5 | 针对性单测、typecheck、lint、format、arch-graph | 18 tests 通过；所列命令退出码 0 | PR 证据目录 |

## 决策记录（Decision Log）

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 不改 `packages/contracts` | 契约已在 C0 合入；本切片只消费 `route.ts` 类型 | 2026-12-20 | 任务说明 |
| `bbox` 为 `null` 记 `unaligned`；有框但对不上或没有文字层记 `page_level` | AC-95 ① 缺框不进精确区域；②③ 对不上只做页级显示 | 2026-12-20 | 规格 AC-95、§7.12 |
| 块号算法版本写入 id 前缀 `b1` | 草案要求算法成为协议一部分；Q8 不做 v1 `bid` 迁移。只借 v1 审查里的稳定块号意图，不迁代码（N-07） | 2026-12-20 | 实现选择 |
| 匹配阈值只作实现常量，不写成新的验收数字 | N-14：不把待定标数值写成已定验收 | 2026-12-20 | RULES N-14 |
| 分栏用水平投影合并，单行不按词间距切开 | 1D 阅读顺序右跳在基线错开会漏切，并会把两端对齐单行误切成 `page_level` | 2026-12-20 | 独立审查阻塞项 |

## 证据链接

- `docs/evidence/296/`：

## 自检

- [ ] 影响 arch / prd 吗？影响就在同一个 PR 里更新。
