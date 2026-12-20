# 执行计划

本任务新增 renderer 纯适配模块，实现与测试合计超过 300 行，按 RULES §2 补本计划。阶段 1 切片边界由 Issue #288 与任务说明给定：只新增 `apps/desktop/src/renderer/pdf-extract/`。

## 现状理解

- 已有行为：阅读器用 PDF.js 把页面画到 canvas；`packages/contracts/src/route.ts` 已有 `NormalizedBBox`、`TextLayerGlyph` 与 `PageTextLayerExtract`。renderer 还没有把页面图和文字层 span 交给 `bbox-align` 的适配层。
- 相关的节：PRD AC-95、§3.5、§8.2；ARCHITECTURE §7.12、§4.2；契约 `route.ts`。
- 还没做的部分：本切片只做 PDF.js 页面图渲染与文字层 span 提取。不改 `shell.tsx` / `main.tsx` / `reader-client.ts`，不接线 IPC，不实现 `bbox-align`。

## 计划 / 实际

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 用注入的 `PDFPageProxy` 与 canvas 工厂渲染页面图，按 DPI 与最大边长缩放，输出 PNG/JPEG 与元数据，并释放 canvas | 已实现 `renderPageImage` | 本模块单测 |
| 2 | `getTextContent()` 把 PDF 左下原点转到左上 `[0,1]` `NormalizedBBox`，过滤空白，保留阅读顺序与行/字体元信息 | 已实现 `extractTextSpans` | 本模块单测 |
| 3 | mock 覆盖坐标、0/90/180/270°、空页/扫描页零 span、缩放上限与资源释放 | 17 个用例通过 | `vitest --config .../vitest.pdf-extract.config.mjs` |
| 4 | 跑针对性单测、typecheck、lint、check:format、check-arch-graph | 均退出码 0；CI 因 renderer 配置 import `node:path` 失败后，改为 `import.meta.dirname` 并补跑 `check:deps` 通过 | PR 描述与 `docs/evidence/292/commands.md` |

## 决策记录（Decision Log）

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 不改根 `vitest.config.ts` 与 `eslint.config.js` | 任务禁止改热点与并行冲突文件。测试用本目录 vitest 配置收集；ESLint 用本目录 `tsconfig.json` 让 project service 找到嵌套 renderer 文件。该配置不得 import `node:`，否则 `ui-through-seam` / `renderer-isolation` 失败 | 2026-12-20 | 任务目录边界与 G5 |
| 不直接 import `@oi/contracts` | `apps/desktop` 未声明该依赖，不能改 `package.json`。本地类型与 `route.ts` 的 `NormalizedBBox` / `TextLayerGlyph` 同形 | 2026-12-20 | 任务目录边界 |
| DPI 与最大边长由调用方传入 | 规格未把页面图 DPI 写成已定验收数字（N-14） | 2026-12-20 | RULES N-14 |

## 证据链接

- `docs/evidence/292/`：本 PR 命令日志

## 自检

- [x] 影响 arch / prd 吗？影响就在同一个 PR 里更新。这次不改规格。
