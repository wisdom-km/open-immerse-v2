# 执行计划

超过 300 行，或跨模块，才复制本模板。本任务只新增 `packages/features/translation/` 的纯域逻辑与单测，并附本计划。Wisdom 2026-12-20 19:31 批准启动 M4，见 [docs/approvals.md](../approvals.md) 与 Issue #288。

## 现状理解

- 已有行为：`packages/contracts` 已有 `StoredTranslationBlock`、`failureKind` 三类与 `ipc/translation.ts` 进度载荷；`packages/features/translation/` 目录还不存在。
- 相关的节：PRD AC-02、AC-06、AC-56–AC-58、AC-72–AC-74；ARCHITECTURE §4.2 `translation`、§7.11、§8.1.1；DESIGN §2.1.2.1、§4.1。
- 还没做的部分：本切片的 SQLite 适配、IPC 接线、占位抽取与完整性校验的完整写入流程、应用层用例。本批只做 domain 纯函数。

## 计划 / 实际

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 建立 `@oi/feature-translation` 包骨架 | 已建 `package.json`、`tsconfig.json`、`src/`、`test/core/` | 本分支 |
| 2 | 实现提示词、缓存键、分批、失败分类、重试、进度、单块重译判定 | 已写入 `src/domain/` | 本分支 |
| 3 | 经 seam 的 core 单测 | 11 个文件、38 个用例通过 | `packages/features/translation/test/core` |
| 4 | 跑针对性 vitest、typecheck、lint、check:format、check-arch-graph | 退出码均为 0 | PR 描述 |

## 决策记录（Decision Log）

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 包不声明 `@oi/contracts` 依赖 | 任务禁止改 `pnpm-lock.yaml`；domain 用与契约同形的本地类型 | 2026-12-20 | 任务边界 |
| `budget_exhausted` 不进入 `failureKind` | 契约与 DESIGN §4.1：预算到顶走页级错误，不塞进块失败原因 | 2026-12-20 | 规格 |
| 提示词若含上下文段落，上下文同时进入缓存键 | ARCHITECTURE §8.1.1「进提示词的每一项都要进键」 | 2026-12-20 | 规格 |

## 证据链接

- `docs/evidence/<PR号>/`：

## 自检

- [ ] 影响 arch / prd 吗？影响就在同一个 PR 里更新。
