# 执行计划

超过 300 行，或跨模块，才复制本模板。跨模块指改动落到多于一个切片，或同时落到 TS 与 worker（[ARCHITECTURE.md](../../ARCHITECTURE.md) §4.2）。复制为 `docs/exec-plans/<分支名>.md`。第一笔提交只有该文件。Forge 审查通过之前不写实现。小任务不用本模板，在 PR 描述写三行现状理解。

计划必须自包含：只读这一份文件就能接手，不依赖聊天记录。引用规格时写节号并链接到文件。目录用途、命名和何时必写见 [README.md](README.md)。

本文件是 `feature/m2-255-md-view-uikit` 的计划。基线是 official main `052e44244db1f746e5360973ad69db06ed7c497e`（#254 已 squash 合入；唯一父提交 `ed6760ceceb64f74a4d805dde65a3262d6dedebb`，tree `8c59eeba2d353db5c93981acf58114ddacfada19`）。不要回写该冻结 tip，不要 rebase 到别的历史上的 main。

Wisdom 2026-12-07 02:18 批准本任务第一笔同时交本计划和批准台账（见 [docs/approvals.md](../approvals.md) 该日 02:18 行）。这覆盖 RULES §2「第一笔提交只有这份计划」的一般写法：同一笔还可以有台账五行和一行规格变更记录。该批准不是实现授权。Forge 审查本计划通过之前，不创建 `packages/ui-kit`，不改 workspace、tsconfig、依赖或产品代码。2026-12-07 23:01 的批准是在 Forge 审查通过之后，授权按本计划实现。下面的「实际」列记的是这一轮。

跟踪 [Issue #255](https://github.com/wisdom-km/open-immerse-v2/issues/255)。本计划只覆盖任务 1（共享 `MarkdownView`）。任务 2（打开单个 `.md` 的 core / seam）和任务 3（S-C 壳）不在本分支开工。

状态（2026-12-09）：任务 1 已合入 official main `e4c75cae7f1b53b9d72cc944a47c50b7cd59f1d5`（PR #256）。本文件保留任务 1 的记录。任务 2 的规格与执行计划见 [feature-m2-255-md-open-core-plan.md](feature-m2-255-md-open-core-plan.md)。任务 3 仍不开工。下面「现状理解」里「仓库没有 `packages/ui-kit`」是写计划时的状态；该包已随 #256 合入。属于任务 2 / 任务 3 的未做项仍然有效。

## 现状理解

实现的 agent 写。Forge 改正这一节。写仓库里已有的行为、相关的节、还没做的部分。

- 产品是英文学术 PDF 的中文对照阅读。本任务是 M2「Markdown 基础」里的共享渲染组件，不是公式提取后的矢量重绘，不做订阅。
- 解析已经在 `packages/features/markdown/src/domain/parse/`（#154 及后续）。`MdDocument`、`MdBlock`、`MdInline`、`MdMathBlocked`、`MdFormulaCrop` 在 [packages/contracts/src/markdown.ts](../../packages/contracts/src/markdown.ts)。KaTeX 安全选项只有 [packages/contracts/src/latex-policy.ts](../../packages/contracts/src/latex-policy.ts) 的 `KATEX_SAFE_OPTIONS`（`throwOnError: true`、`trust: false`、`strict: "ignore"`、`output: "html"`、`maxSize: 20`、`maxExpand: 1000`）、`FORMULA_MAX_CHARS`（8000）和 `UNTRUSTED_LATEX_COMMANDS`。core 把超长或不可信命令标成 `blocked`。
- 仓库没有 `packages/ui-kit`。[docs/arch/03.md](../arch/03.md) 仍写「计划中」。[pnpm-workspace.yaml](../../pnpm-workspace.yaml) 没有这个包。`formula` 切片不存在，`packages/features/formula/src/adapters/katex-renderer.ts` 也不存在。ESLint 已经把 `katex` 限制在未来的 `packages/ui-kit/src/markdown/math.tsx` 与该适配器路径（[eslint.config.js](../../eslint.config.js)）。解析库只能出现在 `features/markdown/src/domain/parse/`。
- `MdImageRef.assetId` 的类型现在是字面量 `null`。带 `assetId` 的是译文裁图节点 `formula_crop` 的其中一支。`ResolvedLink` 写在 [docs/arch/04-01.md](../arch/04-01.md) §4.1，当前 `packages/contracts/src/markdown.ts` 没有这个导出。
- 阅读器已有 `oi-asset://asset/<assetId>` 的拼法，在 `packages/features/reader/src/ui/reader-client.ts` 的 `assetUrl`。协议规则在 [docs/arch/09.md](../arch/09.md)。renderer 里现有的 `dangerouslySetInnerHTML` 禁令只盖住 `apps/desktop/src/renderer/**`。
- 根 [tsconfig.json](../../tsconfig.json) 的 `lib` 只有 ES2023，没有 DOM，也没有 `jsx`，并排除各切片 `src/ui`。带 DOM 的是 [tsconfig.ui.json](../../tsconfig.ui.json)，由 [tools/typecheck.mjs](../../tools/typecheck.mjs) 在根 `tsc` 之后再跑。ESLint 的 `allowDefaultProject` 用 `tsconfig.ui.json`，上限 80。Vitest 默认 `environment: node`，UI 测试靠文件首行 `@vitest-environment happy-dom`。include 还没有 `packages/ui-kit`。
- `check-one-slice` 只数 `packages/features/<切片>/src/`。`markdown-parser-not-in-renderer` 的 from 是各切片 `src/ui`、renderer 和 `pure.ts`，还没有 `packages/ui-kit`。G13 已经禁止 core 依赖 `@oi/ui-kit`。
- 界面规格只读：[DESIGN.md](../../DESIGN.md) 打开路径拆分与 §4.5.3；[docs/design/md-reader.md](../design/md-reader.md) §4.2 S-B、§4.3 S-C、§4.5 S-E；[docs/design-principles.md](../design-principles.md) §1，尤其 P4（用系统行为）和 P7（界面只表达）。标「待审批」的颜色、间距、字号，以及待定标的 5 MB、300 ms、内容宽度，都不是本任务的验收数字。md-reader 正文把共享组件写在切片 UI，文首入库说明已改到 `packages/ui-kit/src/markdown/`。以 ARCH 和入库说明为准，不改正文（N-10）。
- 验收正文在 [docs/prd/06-01-01.md](../prd/06-01-01.md)。落点在 [docs/arch/04-05.md](../arch/04-05.md) §4.5.4、§4.5.5 和 [docs/arch/04-01.md](../arch/04-01.md) §4.1。行数口径在 [docs/arch/06.md](../arch/06.md)。门禁在 [docs/arch/13.md](../arch/13.md) 的 G2、G5、G13–G16、G18。

还没做、并且要等本计划审查通过才做的部分：

- 新建 `@oi/ui-kit`，只画已经交给它的 `MdDocument` 或块。不读文件系统，不解析 Markdown，不解析链接，不监视，不判断越界，不判断写入能力。
- 不把组件接到笔记、译文、问答或 S-C 页面。那些宿主是 M4、M5 和任务 3。
- 不改 `features/markdown/src/domain/parse/`，不换解析库，不新建 `features/markdown/src/ui` 里的共享渲染组件。

## 计划 / 实际

计划列在开工前填。实际列与证据在做完后填。实际列空着，表示还没做。

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 本文件、`docs/approvals.md` 五行（20:19、21:25、23:38、00:53、02:18）和一行 `docs/spec-changelog.md`。批准计数加 `+1+1+1+1+1`。合入同步计数不动。不改已有行。不改 PRD、ARCHITECTURE、DESIGN、md-reader | 本提交 | 本分支文档提交 |
| 2 | 停。等 Forge 审查本计划。通过之前没有实现提交 | Forge 结论 PASS。23:01 才授权实现 | 台账 2026-12-07 23:01 |
| 3 | 新建 `packages/ui-kit`，包名 `@oi/ui-kit`，`type: module`，license `Apache-2.0`。依赖只有 `@oi/contracts`（workspace）、`react`、`react-dom`（与现有 UI 同为 19.3.1）和 `katex`（MIT，已在许可证白名单）。公开入口 `src/index.ts` 只再导出下面的组件。`pnpm-workspace.yaml` 加上 `packages/ui-kit`。不把包接进 `apps/desktop` 的依赖或 build 脚本 | 已建。`katex` 钉在 0.19.1。未改 `apps/desktop`。层间图补了 `UK --> C`，否则 arch-graph 把这份依赖记成未画边。manifest 做了唯一替换。`docs/arch/03.md` 的「计划中」未改 | `docs/evidence/256/commands.md` |
| 4 | 类型检查：根 `tsconfig.json` 排除 `packages/ui-kit/**`。`tsconfig.ui.json` 收录其 `src` 与 `test`。`eslint.config.js` 的 `allowDefaultProject` 加上这些路径。若因此超过现有上限 80，只把上限调到新文件数所需要的数，并在 PR 写明。不改编译选项，不放宽规则，不改 `.github/workflows` | 已按此接入。原上限 80 被新文件顶过，调到 92（80 加本包 12 个 ts/tsx）。另收录 `test-setup`，给 KaTeX 的标准模式准备 | `docs/evidence/256/commands.md` |
| 5 | Vitest `include` 加上 `packages/ui-kit/test/**/*.ts` 与 `*.tsx`。组件测试文件首行 `@vitest-environment happy-dom`，沿用 `@testing-library/react`。默认环境仍是 node。core 测试不 import `@oi/ui-kit` | 已加上。源码扫描用例留在 node。组件用例用 happy-dom | `docs/evidence/256/commands.md` |
| 6 | `packages/ui-kit/src/markdown/markdown-view.tsx`：`MarkdownView` 遍历 `MdDocument.blocks` 并分派。不解析字符串。输入是可结构化克隆的文档或块 | 已实现。也接受块数组 | `docs/evidence/256/commands.md` |
| 7 | `math.tsx`：`MathInline` 与 `MathBlock`。只有这个文件 import `katex`。选项对象就是 `KATEX_SAFE_OPTIONS`，不另写一份。`blocked` 已设置时不调用 KaTeX，显示 `tex` 和错误标记。调用抛错，或结果里出现 KaTeX 错误色，同样显示原文和错误标记，不留空白公式。挂载用 `katex.render` 写入 ref 指向的 DOM。源码里不出现 `dangerouslySetInnerHTML` | 已实现。行内传入同一对象。块级只多 `displayMode: true`，安全字段不另写 | `docs/evidence/256/commands.md` |
| 8 | 一个组件一个文件：`code-block.tsx`（`CodeBlock`）、`md-image.tsx`（`MdImage`）、`md-link.tsx`（`MdLink`）、`blocked-html.tsx`（`BlockedHtml`）、`md-table.tsx`（表格）。[docs/arch/04-01.md](../arch/04-01.md) §4.1 点了这五个文件名。块级或行内遍历若会让 `markdown-view.tsx` 超过建议 250 行，把行内遍历拆到 `inline.tsx`，仍然一种职责一个文件 | 五个文件已建。`markdown-view.tsx` 216 行，未再拆 `inline.tsx` | `docs/evidence/256/commands.md` |
| 9 | `MdImage`：只有非空 `assetId` 才把图片地址设为 `oi-asset://asset/<assetId>`（[docs/arch/09.md](../arch/09.md) 的 URL 形状）。`assetId` 为 `null` 时只显示 alt，不设 `src`。不读 `destination` 来拼 `file://`、`http` 或相对路径。裁图节点上已有的 `assetId` 走同一拼法。不 import reader。组件源码和测试 DOM 里 `file://` 为 0 | 已实现。`MdImageRef.assetId` 仍是字面量 `null`，所以普通图片不设 `src`。裁图的非空 `assetId` 走 `oi-asset://` | `docs/evidence/256/commands.md` |
| 10 | `MdLink` 不导航，不调用 `window.open`，不解析协议。当前契约没有 `ResolvedLink`，本任务不加这个类型。链接文字照节点里的子节点画。可选的 `onLink` 只把节点上已有的 `destination` 交给宿主；缺省不调用。S-E 确认框是任务 3 | 已实现。没有 `<a>`，没有 `ResolvedLink` | `docs/evidence/256/commands.md` |
| 11 | `BlockedHtml` 把 `raw` 当文字显示，并标「已屏蔽 HTML」（[docs/arch/04-05.md](../arch/04-05.md) §4.5.5）。不解析 HTML。把 renderer 上已有的 `dangerouslySetInnerHTML` 语法禁令扩到 `packages/ui-kit/**`，不关规则 | 已实现。禁令扩到 `packages/ui-kit/**`，规则未关 | `docs/evidence/256/commands.md` |
| 12 | 其余节点按契约字段显示：标题、段落、列表、引用、分隔线、脚注、行内代码和强调。wikilink 只显示 `alias` 或 `target`，不查文件。`formula_crop` 的 `page_link` 显示节点上已有的页码，点击跳页留给宿主。流式未闭合公式（AC-47）不在本任务切分 | 已实现。页码只显示，不跳页 | `docs/evidence/256/commands.md` |
| 13 | 测试只构造契约里的节点，不 import `features/markdown/src/domain/parse`，不 import micromark / mdast / markdown-it。覆盖下面「验收」里本任务能证明的句子。视觉待审批的像素、720 宽度、5 MB、300 ms 不写进断言 | 用例在 `packages/ui-kit/test/`。待定标数字没有写进断言 | `docs/evidence/256/commands.md` |
| 14 | 不改 `tools/check-deps/build-rules.mjs`。解析库禁令已经由 ESLint 盖住 ui-kit。若审查要求把 `packages/ui-kit` 补进 `markdown-parser-not-in-renderer` 的 from，那是门禁行为变更，停下来另说，不在实现提交里顺手改 | 未改该文件。缺口写在 PR | `docs/evidence/256/commands.md` |
| 15 | 不改 [docs/arch/03.md](../arch/03.md) 的「ui-kit 计划中」。那一行在 compare-spec-bytes 的 manifest 里。目录建好之后的差距写在 PR，不把「计划中」改成已建 | 未改。`docs/arch/03.md` 仍写「计划中」 | `docs/evidence/256/commands.md` |

实现落点（审查通过之后才创建这些路径）：

- `packages/ui-kit/src/markdown/markdown-view.tsx`
- `packages/ui-kit/src/markdown/math.tsx`
- `packages/ui-kit/src/markdown/code-block.tsx`
- `packages/ui-kit/src/markdown/md-image.tsx`
- `packages/ui-kit/src/markdown/md-link.tsx`
- `packages/ui-kit/src/markdown/blocked-html.tsx`
- `packages/ui-kit/src/markdown/md-table.tsx`
- 行数不够才加的 `packages/ui-kit/src/markdown/inline.tsx`
- `packages/ui-kit/test/` 下的组件测试

建议行数：普通源文件 400，React 组件 250（[docs/arch/06.md](../arch/06.md)）。超过建议上限要在实现 PR 说明理由。行数不单独否决。一个文件一种职责。

### 验收（实现 PR 要能指到的句子）

本任务只证明 ui-kit 这一段。core 里「标成 blocked / html_blocked」的句子已经由解析侧承担，本计划不重做解析，也不把那些 core 句子改记成这个组件 PR 的通过。

- AC-30 的组件快照：同一份夹具 `MdDocument` 里的 `$…$` / `$$…$$` 画成公式。不必接上笔记、译文、问答宿主，也不把「四处宿主已接入」写成通过。
- AC-31：非法或失败的公式显示原文和错误标记，同段其他内容还在，空白公式为 0。
- AC-32 的 ui-kit 部分：调用 KaTeX 时传入的就是 `KATEX_SAFE_OPTIONS`。`blocked` 节点不调用 KaTeX，显示原文。渲染结果里可执行链接为 0。AC-32 的 e2e 和「core 100% 标 blocked」不在本 PR 宣称通过。
- AC-33 的显示部分：`html_blocked` 按文字显示。ui-kit 源码里 `dangerouslySetInnerHTML` 为 0，ESLint 禁令扩到这个包。
- AC-45 的 ui-kit 部分：`packages/ui-kit/src/markdown` 不包含解析、链接解析、监视去抖、越界、阈值或写入能力判断，也不导入 Markdown 解析库。
- 组件不变量（对应 AC-35 的「renderer 不出现 `file://`」，不把整条 AC-35 标成通过）：图片只走 `assetId` 与 `oi-asset://`；不加载远程 URL；源码和 DOM 没有 `file://`。相对路径和 `![[img]]` 的登记是任务 2。

不在本任务验收、也不要写成已通过：AC-34、AC-36、AC-42、AC-46、AC-47、AC-50、AC-53、AC-54、AC-55、AC-56，以及 AC-37–AC-44 的笔记库行为。

### 约束

- 优先系统行为。本组件不自造文件对话框、菜单、拖入区或外链确认框。
- 不给 M2 单文件做文件树。不抄 PDF 双栏 chrome。S-C 顶栏、大纲、文献库「最近」分组属于任务 3，规格在 md-reader §4.2、§4.3 和 DESIGN §4.5.3，本计划只读。
- N-10：不改 `DESIGN.md`、`docs/design-principles.md`、`docs/design/**`。
- N-11：不改 `.cursor/environment.json`、`.cursor/install.sh`。
- N-18：不写、不删、不改名用户的 `.md`，不暴露 `writeFile`。
- N-05：仓库、PR、测试快照和日志里不写密钥、令牌或用户机器上的绝对路径。夹具用短字符串。
- 不改 PR #238，不发版，不关闭 #28。不改 `PRD.md` 与 `ARCHITECTURE.md`（compare-spec-bytes 源）。
- 待定标和「待审批」的数字不写进测试断言，也不回写规格把它们改成已定。

## 决策记录（Decision Log）

只记会影响后续的决定。Wisdom 的决定写原话，并链到 [docs/approvals.md](../approvals.md) 对应行。Forge 的排序标「Forge 排序，非业主决定」。

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 「按推荐：标 Ready，并请 Jone copy 审查 #254 @ 017e383d505ded125eb66e7cedb23b5a67b8e753。先不合入，不开工实现，不发版，不合入 #238。」 | 补记。见台账 2026-12-06 20:19。不是本计划的实现授权 | 2026-12-06 20:19 | Wisdom |
| 「按推荐：squash 合入 #254 @ 017e383d505ded125eb66e7cedb23b5a67b8e753。不发版，不关 #28，不合入 #238，不开工实现。」 | 补记已发生的合入。main 即本分支基线。见台账 2026-12-06 21:25。本行不授权再次合入 | 2026-12-06 21:25 | Wisdom |
| 「按推荐：先开 MarkdownView / 打开单个 .md 的跟踪 Issue。先不开工实现，不合入 #238，不发版，不关 #28。20:19 与 21:25 批准行留到后续文档提交再补。」 | 跟踪 Issue #255。见台账 2026-12-06 23:38 | 2026-12-06 23:38 | Wisdom |
| 「按推荐：批准 #255 开工。先拆实现任务并写出交接指令，确认后再开 Cloud Agent。不合入 #238，不发版，不关 #28。20:19、21:25 与 23:38 批准行写进实现分支的文档提交，不回写当前冻结 main。」 | 当时授权的是拆任务。开 Cloud Agent 另经 02:18 确认。见台账 2026-12-07 00:53 | 2026-12-07 00:53 | Wisdom |
| 「按推荐：按此三步拆分，先开任务 1 的 Cloud Agent。任务 1 第一笔只提交执行计划和 20:19、21:25、23:38、00:53 批准行，审完计划再写实现。不合入 #238，不发版，不关 #28。不回写当前冻结 main。」 | 本文件所依据的开工范围。第一笔只有计划和批准行。审完再写实现。不是同一轮写完 ui-kit，也不是任务 2 / 任务 3。见台账 2026-12-07 02:18 | 2026-12-07 02:18 | Wisdom |
| 「按推荐：授权同一 Agent 按已审计划在 #256 上实现 ui-kit。不开任务 2 / 任务 3，不标 Ready，不合入 #256，不合入 #238，不发版，不关 #28。不回写当前冻结 main。」 | 本实现所依据的授权。不开任务 2 / 任务 3，不标 Ready，不合入。见台账 2026-12-07 23:01 | 2026-12-07 23:01 | Wisdom |
| 「按推荐：标 Ready，并请 Jone copy 审查 #256 @ 702695d936f2979d5946a8eb21bb8f9e90bfc88e。先不合入，不开任务 2 / 任务 3，不发版，不合入 #238，不关 #28。不回写当前冻结 main。」 | Ready 与审查授权。审查对象是实现 tip `702695d`。不是合入，不是任务 2 / 任务 3。见台账 2026-12-08 13:03 | 2026-12-08 13:03 | Wisdom |
| 「按推荐：授权 Jone copy 审查 #256 @ 1e5a1249a574a5c3964e512d47ea6ac85057055a。先不合入，不开任务 2 / 任务 3，不发版，不合入 #238，不关 #28。不回写当前冻结 main。」 | 对新 tip 的只读复审授权。13:03 对 `702695d` 的审查因 head 漂移已停。不是合入，不是任务 2 / 任务 3。见台账 2026-12-08 21:16 | 2026-12-08 21:16 | Wisdom |
| 放置三项均选 A：阅读用 S-C；最近在文献库分组；单个 `.md` 不进全部论文、本批不点亮笔记库 | 已在台账 2026-12-06 17:11。本任务不实现 S-C 壳，只让以后的 S-C 能复用 `MarkdownView` | 2026-12-06 17:11 | Wisdom |
| `MdImage` 在 `assetId` 仍是类型 `null` 时不设 `src`；不在本 PR 放宽 `MdImageRef` | 契约先行。放宽 `assetId` 属于另一次 contracts PR。组件不从 `destination` 猜路径。Forge 排序，非业主决定 | 2026-12-07 | Forge 排序，非业主决定 |
| 不新增 `ResolvedLink`。`MdLink` 不导航 | 该类型还没在现行 `markdown.ts` 导出。导航和 S-E 属于任务 3。Forge 排序，非业主决定 | 2026-12-07 | Forge 排序，非业主决定 |
| 实现 PR 不改 `docs/arch/03.md` 的「计划中」，也不改 dependency-cruiser 规则文件 | 前者牵 compare-spec-bytes；后者是门禁行为。差距写在 PR。Forge 排序，非业主决定 | 2026-12-07 | Forge 排序，非业主决定 |
| 单文件图片以打开文件所在目录为根、越界不读 | 这是任务 2 的 Decision Log 事项。本组件不读盘，不在这里代定。交接指令已要求任务 2 把它标成 Forge 排序 | 2026-12-07 | 留给任务 2 |

## 证据链接

- `docs/evidence/256/commands.md`：计划提交 `139f90c` 的文档检查，以及实现提交上跑过的测试与门禁。没跑的命令不写成通过。未改日志。

## 自检

- [x] 影响 arch / prd 吗？不改 `PRD.md`、`ARCHITECTURE.md` 索引、`DESIGN.md`、`docs/design/**`。`docs/arch/03.md` 仍写 ui-kit「计划中」。实现时只在 `docs/arch/05-01.md` 补了层间图已有依赖 `UK --> C`，并在 compare-spec-bytes manifest 做了唯一替换。不补这一条，arch-graph 测试把 `math.tsx` 对 `@oi/contracts` 的 import 记成未画边。
