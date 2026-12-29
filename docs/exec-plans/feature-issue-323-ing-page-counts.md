# 执行计划

分支 `feature/issue-323-ing-page-counts`。基线 `main@1e0d6a8848ce2e45e09a3284446c962ec5b42be3`。开工前 `git fetch origin main`，SHA 未动。本任务跨 `ingest` 切片与桌面主进程装配，按 [RULES.md](../../RULES.md) §2 先写本计划。

Wisdom 于 2026-12-29 20:49 Asia/Shanghai（卡片 `t4254s23407`）批准 Issue #323 规格与 Loom 原则检查。本任务只做 Issue #323 的任务 3：把桌面主进程直接建表的 `ing_document_page_counts` 归拢到 `ingest` 切片的 `migrations/` 与 `adapters/`。不搬动 `ing_page_facts`。不改用户可见界面与文案。

[docs/approvals.md](../approvals.md) 在本基线上最新一行是 2026-12-21 22:18，没有 2026-12-29 20:49 这一行。本计划按任务说明与 Issue #323 正文执行，不补写台账。

本任务受 UI 与业务核心解耦约束：ARCHITECTURE.md §2.1 与 RULES.md §8。改 UI 不得改变核心行为，也不得让核心测试失败；seam 不够用时先停下来说明缺什么。

任务类型：core 改动。涉及切片：`ingest`。桌面主进程只改装配与页数解析，不改 renderer / preload。G18 只统计 `packages/features/*/src/`，本 PR 只动 `ingest` 的 `src/`。

## 现状理解

- 已有行为：`apps/desktop/src/main/page-count-resolver.ts` 在创建解析器时执行 `CREATE TABLE IF NOT EXISTS ing_document_page_counts`，并用直接 SQL 读写该表。查询失败返回 `undefined`。进度分母取真实总页数。`apps/desktop/test/main/reading-page-count-restart.test.ts` 覆盖重启后续跑剩余页。`ing_page_facts` 仍由 `apps/desktop/src/main/page-facts-sqlite-store.ts` 直接建表，不在本任务范围。`packages/features/ingest` 目前没有 `migrations/`，`package.json` 也没有 `./adapters` 导出。`translation` / `document` 已有 `migrations/0001_*.sql` 与 `apply-*-migrations.ts`。`openAppStorage` 按切片迁移写入 `schema_migrations`（[ARCHITECTURE.md](../../ARCHITECTURE.md) §8.2）。`openWiredLibrary` 目前把 settings 与调用方传入的 extra migrations 交给存储打开流程；ingest 迁移尚未登记。
- 相关的节：[docs/arch/02-04.md](../arch/02-04.md) §2.4、[docs/arch/03-01.md](../arch/03-01.md) §3.1、[docs/arch/04-02.md](../arch/04-02.md) `ingest` 行、[docs/arch/08-02.md](../arch/08-02.md) §8.2、[docs/arch/08-04.md](../arch/08-04.md) §8.4、[RULES.md](../../RULES.md) §2 / §3 第 5 条 / N-14、Issue #323 例外 2。
- 还没做的部分：ingest 迁移文件、迁移执行器、SQLite 页数 store、`./adapters` 导出、主进程改为调用适配器、旧行在迁移后仍可读的断言。任务 1（页图桥接）与 `ing_page_facts` 不在本 PR。

## 计划 / 实际

计划列在开工前填。实际列与证据在做完后填。

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 写入本计划并作为第一笔提交 | 已提交 `fbf80fb` | 本文件 |
| 2 | 新增 `packages/features/ingest/migrations/0001_ing_document_page_counts.sql`：`CREATE TABLE IF NOT EXISTS`，列与现表一致；禁止 `DROP TABLE` 与改名重建 | 已写入，只用 `CREATE TABLE IF NOT EXISTS` | `packages/features/ingest/migrations/0001_ing_document_page_counts.sql` |
| 3 | 新增 `apply-ingest-migrations.ts`、`sqlite-page-count-store.ts`、`src/adapters/index.ts`；`package.json` 导出 `./adapters`；补 `@oi/platform-node` 依赖；更新 README | 已按 translation 写法落地 | `packages/features/ingest/src/adapters/` |
| 4 | `page-count-resolver.ts` 改为调用 `@oi/feature-ingest/adapters`；`openWiredLibrary` 登记 ingest 迁移，使生产打开库时写入 `schema_migrations`。读失败仍返回 `undefined` | 解析器改走适配器；登记抽到 `wired-library-migrations.ts`，避免 `library-wiring.ts` 再涨行 | `apps/desktop/src/main/page-count-resolver.ts`、`wired-library-migrations.ts` |
| 5 | 补 ingest 适配器测试：旧表旧行在迁移后仍可读；`schema_migrations` 记下 `0001_ing_document_page_counts.sql`。跑现有 page-count / restart 测试 | 旧行、`schema_migrations`、resolver 与 restart 测试已通过 | `packages/features/ingest/test/adapters/`、`apps/desktop/test/main/page-count-legacy-migration.test.ts` |
| 6 | `pnpm run check` 与定向测试通过后开 Draft PR，正文含 `Refs #288` 与 `Refs #323` | `85f83ee` 上 check 与定向测试退出码 0。Draft PR #330 | [docs/evidence/330/commands.md](../evidence/330/commands.md) |

## 决策记录（Decision Log）

只记会影响后续的决定。Wisdom 的决定写原话，并链到 [docs/approvals.md](../approvals.md) 对应行。Forge 的排序标「Forge 排序，非业主决定」。

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 批准 Issue #323 规格与 Loom 原则检查 | 任务说明所记：Wisdom 于 2026-12-29 20:49 批准。基线 `main@1e0d6a8848ce2e45e09a3284446c962ec5b42be3`。卡片 `t4254s23407`。台账尚无对应行，本 PR 不补 approvals | 2026-12-29 20:49 | Wisdom |
| 迁移只用 `CREATE TABLE IF NOT EXISTS`，不 `DROP`、不改名重建 | 旧库里表可能已存在但不在 `schema_migrations`。N-14 禁止删除或改写用户数据迁移 | 2026-12-29 | 本计划，按任务说明 |
| 生产打开库时把 ingest 迁移交给 `openAppStorage` | §8.2 要求切片迁移记入 `schema_migrations`。`applyIngestMigrations` 仍保留，供测试与解析器在表尚未建立时幂等建表，写法对齐 translation / document | 2026-12-29 | 本计划 |
| 不搬动 `ing_page_facts` | Issue #323 任务 3 批准范围只覆盖 `ing_document_page_counts` | 2026-12-29 | 任务说明 |
| 读失败仍返回 `undefined` | 保持现有 `page-count-resolver` 行为，不把读失败暴露为新错误态 | 2026-12-29 | 任务说明 |
| ingest 迁移登记抽到 `wired-library-migrations.ts` | `library-wiring.ts` 在基线上已是 604 行。登记逻辑单独成文件，装配根行数不增加 | 2026-12-29 | 本计划 |

## 证据链接

- `docs/evidence/330/`：见 [commands.md](../evidence/330/commands.md)

## 自检

- [ ] 影响 arch / prd 吗？影响就在同一个 PR 里更新。本任务回收已批准的临时例外，不改规格正文。
