# 执行计划

超过 300 行，或跨模块，才复制本模板。本任务同时改规格文档与 `packages/contracts`，按 RULES §2 写本计划。Wisdom 2026-12-20 19:31 已批准立即启动 C0，见 [docs/approvals.md](../approvals.md)。

## 现状理解

- 已有行为：PRD §8.2 已把第一版默认写成 `multimodal-only`；架构 §7.12 / §4.2 / §7.1 仍写过渡默认 `multimodal-layout`，打开 PDF 即提交作业。`packages/contracts` 已有译文块、外发项、预算拒绝码，但没有 `route.ts`、翻译 IPC、三格式注册表 schema。
- 相关的节：PRD §3.5、§8.2；ARCHITECTURE §4.1、§4.2、§7.1、§7.12、§8.1.1；DESIGN §2.1.2.1、§4.1、§4.2、§4.3。
- 还没做的部分：阶段 1–3 的 providers、budget、settings、document、formula、parsing、translation、desktop 接线与 UI。本批只做规格同步与契约。

## 计划 / 实际

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 同步架构默认路线、触发时机与切片归属 | 已改 `docs/arch/07-12.md`、`04-02.md`、`07-01.md`；#41 条款写入 `07-00.md` | 本分支 diff |
| 2 | 同步 DESIGN 的 Q-M4-1/2/3 与首波延后项 | 已改 `DESIGN.md` | 本分支 diff |
| 3 | 补齐 M4 契约与针对性测试 | 已新增 `route.ts`、`provider-config.ts`、`ipc/translation.ts`、`ipc/settings-ai.ts` 及测试 | `packages/contracts` |
| 4 | 跑契约测试、typecheck 与仓库门禁 | `vitest run packages/contracts` 54 files / 280 tests 通过；`typecheck`、`typecheck:core`、`lint`、`check:format`、`check:size`、`check:deps`、`check:core-tests`、`check-docs`、`check-arch-graph`、`codegen` 退出码 0；codegen 无 diff | PR 描述 |
| 5 | 补 compare-spec-bytes 唯一替换，修复 CI `node` | manifest 追加 13 条 ARCHITECTURE 替换；`link-rewrites.txt` 只改 `04-01` 与 `07-12` 两处行号。`compare.mjs` 与 `compare.test.ts` 退出码 0 | `docs/evidence/289/commands.md` |
| 6 | 清掉残留过渡默认与旧打开触发，并对齐 #41「上传」 | 已改 `07-04.md`、`16.md`、`03-05.md`、`06-01-12.md`、`10.md`、`DESIGN.md`；manifest 再追加对应唯一替换 | 本分支 diff |

## 决策记录（Decision Log）

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| Q-M4-1/2/3 全部选 A，并启动 C0 | 「按推荐全部批准：Q-M4-1/2/3 全部选 A，同步规格漂移并创建 M4 追踪 Issue，立即启动阶段 0（C0 规格与契约 PR）。」 | 2026-12-20 19:31 | Wisdom，卡 `t4126s22447` |
| 翻译与 AI 服务 IPC 先 `expose: false` | 阶段 3 接线后再打开，避免提前改 preload 调用面 | 2026-12-20 | 任务说明 |
| `saveParseService.format` 保持非空字符串 | 不破坏已合并的解析服务通道 | 2026-12-20 | 任务说明：向后兼容 |

## 证据链接

- `docs/evidence/289/commands.md`

## 自检

- [x] 影响 arch / prd 吗？影响就在同一个 PR 里更新。
