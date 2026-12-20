# 执行计划

超过 300 行才写本计划。本任务只新增 `packages/features/formula/`，外加本计划与证据目录。Issue #288 阶段 1 切片 5。

## 现状理解

- 已有行为：开工前 `packages/features/formula/` 不存在。契约已有 `StoredTranslationBlock.failureKind`（`check_failed` / `network` / `model_error`）与 `FormulaCropRef`。`contracts/src/formula.ts` 仍未落地。第一版路线是 `multimodal-only`，判定不含 Jev。
- 相关的节：PRD §3.4、§3.5、§8.2、AC-03、AC-72、AC-89；ARCHITECTURE §4.2 `formula`、§7.5、§7.12、§8.1.1；RULES N-17。
- 还没做的部分：五项程序核对里的位置、编号、文字层一致性，KaTeX 适配器，Jev 评分，以及 translation / ingest 接线。本切片只做第一版程序化语法校验与降级链。

## 计划 / 实际

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 建立 formula 包与 domain 校验 | 已新增分隔符、花括号、控制字符、损坏 LaTeX、占位符与数量核对 | `packages/features/formula/` |
| 2 | 第一版降级链：通过则 `format-checked-latex`，失败则保留原文并回退 `FormulaCropRef` / `check_failed` | 已实现；不产生 `verified-latex` | `display-fallback.ts`、`translation-formula-check.ts` |
| 3 | 针对性单测与 typecheck / lint / format / arch-graph | 26 tests 通过；typecheck、lint、check:format、check-arch-graph 退出码 0 | `docs/evidence/290/commands.md` |

## 决策记录（Decision Log）

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 不用 KaTeX，改确定性语法校验 | 任务要求零新增外部依赖；`katex` 目前只挂在 ui-kit | 2026-12-20 | 任务说明 |
| 不引入 Jev，通过只标 `format-checked-latex` | 第一版判定不含 Jev；N-17 禁止把格式核对标成已核验 | 2026-12-20 | 任务说明 |
| 不改 `packages/contracts` | 切片边界；`FormulaDecision` 契约尚未合入，显示决定用本切片字面量并对齐现有 `FormulaCropRef` | 2026-12-20 | 任务说明 |
| `pnpm-lock.yaml` 只登记本工作区包的两条 workspace 依赖 | 声明 `@oi/contracts` 与 `@oi/kernel` 后 frozen install 与 typecheck 才能解析；没有新增外部 npm 包 | 2026-12-20 | 实施记录 |

## 证据链接

- [`docs/evidence/290/commands.md`](../evidence/290/commands.md)

## 自检

- [x] 影响 arch / prd 吗？影响就在同一个 PR 里更新。本批不改规格。
