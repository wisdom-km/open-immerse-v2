# 执行计划

超过 300 行，或跨模块，才复制本模板。跨模块指改动落到多于一个切片，或同时落到 TS 与 worker（[ARCHITECTURE.md](../../ARCHITECTURE.md) §4.2）。复制为 `docs/exec-plans/<分支名>.md`。第一笔提交只有该文件。Forge 审查通过之前不写实现。小任务不用本模板，在 PR 描述写三行现状理解。

计划必须自包含：只读这一份文件就能接手，不依赖聊天记录。引用规格时写节号并链接到文件。目录用途、命名和何时必写见 [README.md](README.md)。

本文件是 `feature/m2-255-md-open-core-plan` 的计划。基线是 official main `e4c75cae7f1b53b9d72cc944a47c50b7cd59f1d5`（PR #256 任务 1 已 squash 合入；提交说明 `feat(ui-kit): 共享 MarkdownView（任务 1） (#256)`）。不要回写该 tip。

跟踪 [Issue #255](https://github.com/wisdom-km/open-immerse-v2/issues/255)。本计划只覆盖任务 2：打开单个 `.md` 的 core / seam，以及宿主按扩展名分流的接线规格。任务 3（S-C 壳与呈现）不开工。不发版，不合入 #238，不关 #28。

Wisdom 2026-12-09 03:02 批准 Loom 原则检查，并授权在同一次文档里定稿 PRD / ARCHITECTURE / RULES 与本计划（见 [docs/approvals.md](../approvals.md) 该日 03:02 行）。这覆盖 RULES §2「第一笔提交只有这份计划」的一般写法：同一笔还有规格最小更新、台账两行和一行规格变更记录。该批准不是实现授权。本文件写完并开 Draft 之后停。没有另一次明确授权之前，不写产品代码，不改 `packages/contracts` 源码。

任务 1 的记录留在 [feature-m2-255-md-view-uikit.md](feature-m2-255-md-view-uikit.md)。

## 现状理解

实现的 agent 写。Forge 改正这一节。写仓库里已有的行为、相关的节、还没做的部分。下列事实按 main `e4c75cae` 核对。没跑过的调用标未核实。

- 产品是英文学术 PDF 的中文对照阅读。本任务是 M2「Markdown 基础」里打开单个本地 `.md` 的数据面，不是公式提取后的矢量重绘，不做订阅。
- 放置已定（2026-12-06 17:11，三项 A）：阅读用 S-C，挂在已有「阅读」场景；最近在文献库分组（「最近 PDF」/「最近本地 Markdown」）；单个 `.md` 不进「全部论文」，本批不点亮「Markdown 笔记库」。见台账该行。DESIGN 与 [docs/design/md-reader.md](../design/md-reader.md) 已由 PR #254 合入。Loom 2026-12-09 原则检查结论是无需改这两份设计文件。本计划不改它们（N-10）。
- 任务 1 已合入。`packages/ui-kit/src/markdown/markdown-view.tsx` 216 行，输入是 `MdDocument` 或块数组。`MdImage`（`md-image.tsx`）对 `MdImageRef` 只显示 alt，不设 `src`。`FormulaCrop` 上已有的非空 `assetId` 拼 `oi-asset://asset/<assetId>`。宿主（`apps/desktop` 与其他切片）还没有依赖 `@oi/ui-kit`。
- `packages/contracts/src/markdown.ts` 里 `MdImageRef.assetId` 的类型是字面量 `null`（该文件约第 37–41 行）。`MdDocument.links` 的类型是 `readonly []`。`renderMarkdown` 返回 `fileId: null`、`links: []`、`truncated: false`。`MdDocumentWindow`、`MdSource`、`MdFileId`、写入契约类型已经存在。现行 `markdown.ts` 没有导出 `ResolvedLink`，也没有 `MdFileEvent`。`outside_vault` 只出现在 `MdWriteErrorCode`。
- `![[...]]` 在 `packages/features/markdown/src/domain/parse/wikilink-syntax.ts` 里被读成 `wikilink`，`embed: true`。`MarkdownView` 对 `t: "wikilink"` 只显示 `alias ?? target`，不看 `embed`。因此 `![[img]]` 今天是文字，不是图片。AC-35 要经 `assetId` 显示之前，处理路径见 Decision Log 的 D-02，尚未选定。
- `packages/features/markdown/src/` 只有 `domain/`、`index.ts`、`pure.ts`。没有 `application/`，没有 `adapters/`。没有 `packages/contracts/src/ipc/markdown.ts`。没有 `md_recent` 迁移。
- 宿主：`apps/desktop/src/main/library-menu.ts` 的「文件」菜单项是「打开…」，加速键 `CmdOrCtrl+O`，事件 `oi-open-file`（约第 26、38 行）。`library-wiring.ts` 502 行；`showOpenDialogSync` 的 filters 只有 `pdf`（约第 132–135 行）。`open-document-wiring.ts` 79 行，装配的是按文献库条目打开 PDF，不是文件对话框。preload `invokeDropped` 已调用 `webUtils.getPathForFile`（`apps/desktop/src/preload/index.ts` 第 15 行）。Electron 版本钉在 `apps/desktop/package.json` 的 `45.2.1`。该 API 在这个版本上的可用性没有跑验证，标未核实。`apps/desktop/src/renderer/shell.tsx` 266 行。文献库非 PDF 文案仍是「只支持 PDF」（`packages/features/library/src/ui/messages.ts`）。主按钮文案是「打开文件…」。菜单标签与规格里的「打开文件…」措辞不同，只记录，不改菜单，不改 DESIGN。
- `oi-asset://` 的目标规则在 [docs/arch/09.md](../arch/09.md)。该 tip 上 `apps/desktop/src/main/reading-asset-protocol.ts` 只放行文献库条目目录内的 `source.pdf`（`application/pdf`）。单文件图片与笔记库图片的 PNG / JPEG / GIF / WebP 分支没有实现。没有另跑协议请求。
- `packages/features/markdown/README.md` 仍写「M1 空切片。没有用例，也没有领域规则。」与目录里已有的 `domain/parse/` 不符。本计划不改这份 README。
- 验收正文在 [docs/prd/06-01-01.md](../prd/06-01-01.md)（AC-34、AC-35、AC-36、AC-42、AC-45、AC-46）。时延在 [docs/prd/06-02.md](../prd/06-02.md) 的 QM-15，目标栏仍是「待基准定标」。落点在 [docs/arch/04-05.md](../arch/04-05.md) §4.5.3–§4.5.6 与本节对应的 §4.5.9，以及 [docs/arch/09.md](../arch/09.md)。里程碑指针在 [docs/prd/08-01.md](../prd/08-01.md)「M2 单文件的任务拆分」。
- 待定标与待审批的数字不进入验收，也不写进将来的测试断言：单文件大小上限（方案建议 5 MB）、文件事件去抖（方案建议 300 ms）、外部修改到界面更新（QM-15 建议 ≤ 1 秒）、内容最大宽（DESIGN 写约 720，数值待审批）。

还没做，并且要等规格审查通过、另一次实现授权、以及契约 PR 合入之后才做的部分：

- 读单个 `.md`、监视、把根目录内的图片登记成 `assetId`、返回错态码、写 `md_recent`、在 main 按扩展名分流。
- 放宽 `MdImageRef.assetId`，新增 `ipc/markdown.ts` 与 `MdFileEvent`。
- S-C 壳、最近分组 UI、错态文案、ReloadToast、S-E、DropZone 文案。这些是任务 3。

## 任务 2 / 任务 3 分界

Loom 2026-12-09 按「数据 vs 呈现」划分。03:02 批准了该结论。

| 项 | 任务 2（数据 / core / seam） | 任务 3（呈现 / S-C 壳） |
| --- | --- | --- |
| 菜单「打开…」/ Mod+O、主按钮「打开文件…」 | main 按扩展名分流：`.md` → `markdown.openFile`，`.pdf` → 既有文献库导入 | — |
| 拖入 | preload 取路径交 main 重新校验；非 `.md` 且非 PDF 时返回 `not_markdown`，不写 `lib_` | DropZone / 空态文案改「把 PDF 或 .md 拖到这里」（DESIGN 已有这句，接线后的文案属任务 3） |
| 最近 | `md_recent` 记录、`listRecent`、`{ recentId }` 再打开；seam 不返回绝对路径 | 「最近本地 Markdown」分组 UI、丢失态、移除；行内「⋯」限「打开 / 从列表移除 / 在文件管理器中显示」 |
| 阅读正文 | 交付 `MdDocument` / `MdDocumentWindow`、图片 `assetId` | S-C 顶栏 / 大纲 / 正文接线 `MarkdownView` |
| 外部修改 | 监视、去抖、`markdown.onFileEvent`、按 `revision` 判断是否重载 | 重载提示的呈现；滚动位置保持 |
| 删除 / 移动 | 事件 `deleted` / `renamed` | 顶部横幅「文件已被移动或删除」 |
| 错态 | `not_found` / `not_markdown` / `permission_denied` / `decode_failed` / `too_large`，以及字段 `truncated` | 错态文案与呈现（就地，不用 toast） |
| 外链 | 不交付确认框。任务 2 不新增 `ResolvedLink` | S-E 确认框，再交系统浏览器（AC-42） |

## 计划 / 实际

计划列在开工前填。实际列与证据在做完后填。实际列写「未做」的步骤没有实现授权。

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 本文件；任务 1 计划的状态行；[docs/prd/08-01.md](../prd/08-01.md) 的任务拆分；[docs/arch/04-05.md](../arch/04-05.md) §4.5.9 与 [docs/arch/09.md](../arch/09.md) 的单文件图片缺口；RULES N-25；台账 02:52 与 03:02；一行规格变更记录；compare-spec-bytes 的唯一替换。不改 DESIGN，不改产品代码，不改 `packages/contracts` 源码 | 本提交 | 本分支文档检查 |
| 2 | 停。等 Wisdom 批准本规格，并另一次明确授权实现。Forge 审查本计划通过之前没有实现提交 | 未做 | — |
| 3 | 契约 PR（契约先行，另一次 PR，先合入）：放宽 `MdImageRef.assetId` 为 `AssetId \| null`；新增 `MdFileEvent`；新增 `packages/contracts/src/ipc/markdown.ts`（通道、schema、错误码）。形状见下文。不新增 `ResolvedLink`。合入前不写 markdown 用例与宿主分流 | 未做。未授权 | — |
| 4 | `markdown` 切片 domain：单文件根目录策略、扩展名判定、大小与截断、去抖。阈值保持可配置，断言不锁死待定标数字。不改 `domain/parse/` | 未做。未授权 | — |
| 5 | application：`open-file` / `read-file` / `list-recent` / `close` / `get-capabilities` 与端口。`getCapabilities` 恒 `{ canWrite: false }`。`path-picker` 由 desktop main 注入 | 未做。未授权 | — |
| 6 | adapters：读文件、监视、`md_recent`、根目录内图片登记。adapters 无 `fs` 写入类导入。不注入 `MdFileWriter` | 已实现。监视用 Node `fs.watch`（D-07）。宿主装配见步骤 7 | `docs/evidence/262/commands.md` |
| 7 | 宿主分流：新建 `apps/desktop/src/main/open-target-router.ts` 与 `markdown-wiring.ts`（建议名，见 Decision Log）。菜单 / Mod+O、主按钮、拖入、最近走这一处。`.md` 不写 `lib_`。不把分流堆进 `library-wiring.ts` 或 `shell.tsx` | 已实现。Draft PR #266。基线 `1de49e3e0406eb517046295aabbdb6f43903dfe9`。文献库通道对 `.md` 与其它非 PDF 回 `cancelled`；`not_markdown` 留在 main 的分流结果 | `docs/evidence/266/commands.md` |
| 8 | `oi-asset://` 的 Markdown 图片类型分支。D-08 未决之前不先改 `reading-asset-protocol.ts` | 已实现。D-08 方案 A。基线 `e4afb71436a3930302b3d4560c645ae8c04d04a6`。新建 `apps/desktop/src/main/markdown-asset-protocol.ts`，`reading-asset-protocol.ts` 只做薄路由。`MdImage` 显示仍归任务 3。不把 AC-35 整句标成通过 | `docs/evidence/267/commands.md` |
| 9 | `packages/features/markdown/test/core/` 覆盖 AC-34 / AC-35 / AC-36 的 core 部分、错态、越界读取次数 0、`lib_` 记录数不变、seam 不返回绝对路径。AC-42 的确认框不在这批宣称通过 | 未做。未授权 | — |

步骤 4–9 跨 `markdown` 切片与 `apps/desktop`。它们属于同一项已批准的任务 2（打开单个 `.md` 的 core / seam + 宿主分流），但契约必须先单独成 PR（步骤 3，RULES §2）。宿主接线若与切片实现拆成两次实现 PR，仍然算任务 2，不算任务 3。一个 PR 只动一个切片（G18）；`apps/desktop` 的装配若必须与切片同 PR，实现 PR 里写明为什么不能再拆，并给出审查顺序（RULES §1.7）。本计划不预写那次的不拆理由。

### 建议目录（未创建）

对齐 [docs/arch/04-05.md](../arch/04-05.md) §4.5.2 已点名的文件。下面多出来的名字是建议。一个文件一种职责。行数只作提示，不单独否决：普通源文件建议 400，入口与装配建议 100。

```
packages/contracts/src/markdown.ts          # 契约 PR：放宽 MdImageRef.assetId
packages/contracts/src/ipc/markdown.ts      # 契约 PR：通道、schema、错误码、事件

packages/features/markdown/src/domain/single-file-root-policy.ts
packages/features/markdown/src/domain/md-file-kind.ts
packages/features/markdown/src/domain/image-ref-extract.ts
packages/features/markdown/src/application/use-cases/open-file.ts
packages/features/markdown/src/application/use-cases/read-file.ts
packages/features/markdown/src/application/use-cases/list-recent.ts
packages/features/markdown/src/application/use-cases/close.ts
packages/features/markdown/src/application/use-cases/get-capabilities.ts
packages/features/markdown/src/adapters/node-md-file-reader.ts
packages/features/markdown/src/adapters/node-file-watcher.ts
packages/features/markdown/src/adapters/sqlite-md-recent-store.ts
packages/features/markdown/src/adapters/single-file-asset-registrar.ts
packages/features/markdown/migrations/        # md_recent，前缀 md_

apps/desktop/src/main/open-target-router.ts   # 建议。按扩展名分流
apps/desktop/src/main/markdown-wiring.ts      # 建议。装配，保持短
```

`vault-limits.ts`、`watch-debounce.ts`、`ipc-handlers.ts` 已在 §4.5.2 点名，实现时沿用那些名字。单文件根目录策略可以沿用 `vault-path-policy.ts` 的命名，只要一个文件一种职责，并且不把 M3 的库扫描写进单文件策略。

### 契约先行的形状（写在规格里，本 PR 不改源码）

`packages/contracts/src/ipc/markdown.ts` 将来至少包含：

| 命令 / 事件 | 输入 → 输出 | 错误码 |
| --- | --- | --- |
| `markdown.openFile` | `{}` 或 `{ recentId }` 或 `{ dropped: true }` → `{ source, doc: MdDocumentWindow }` | `not_found`、`not_markdown`、`permission_denied`、`decode_failed`、`too_large` |
| `markdown.close` | 已打开的文件 id → `void` | 沿用打开侧已有码；停止监视 |
| `markdown.listRecent` | 无路径参数 → 最近项（文件名、所在文件夹名、`recentId`） | 不返回绝对路径 |
| `markdown.getCapabilities` | 无 → `{ canWrite: false }` | — |
| `markdown.onFileEvent` | → `MdFileEvent` | 载荷不含绝对路径。种类至少 `modified` / `deleted` / `renamed` |

`MdDocumentWindow` 已存在，复用，不改形状。超限时文档字段 `truncated: true`，阈值不写死。图片越界用已有码 `outside_vault`，不新造码。`MdImageRef.reason`（`missing` / `outside_vault` / `remote_blocked` / `unsupported`）是否加字段，未决（D-05）。

拖入传输沿用已有 `dropped-file`：路径只在 preload 取，请求体不带绝对路径。先例是 `library.importDropped`。

### 宿主分流要点

分流只在 main。renderer 收到的是 seam 结果。

1. `.pdf`：走现有 `library` 导入，不调用 `markdown.openFile`。
2. `.md`：调用 `markdown.openFile`。不写 `lib_`，文献库记录数不变（AC-34）。
3. 其他扩展名：返回 `not_markdown`，不写 `lib_`。`.markdown` 是否算 `.md` 未决（D-06）。在未决之前，非 `.md` 按 AC-34 返回 `not_markdown`。
4. 对话框的 filters 今天只有 `pdf`。实现时让同一对话框能选 `.md`，选择结果仍回 main 再校验，不靠过滤器当安全边界。
5. 四个入口共用这一处：菜单「打开…」/ Mod+O、文献库主按钮「打开文件…」、拖入、最近里的 `{ recentId }`。不为 Markdown 再加一个菜单项或第二个主按钮。
6. 打开后的场景仍是已有的「阅读」。不开第二个窗口，不新开第四场景。场景切换与 S-C 壳是任务 3。本任务只保证分流结果能交给以后的壳。

`library-wiring.ts` 在基线 tip 上是 502 行，`shell.tsx` 是 266 行。分流与 markdown 装配用新文件，避免把第二种职责堆进这两个文件（N-23、N-25）。

### 验收（本任务要证明的可观察行为）

编号对应 [docs/prd/06-01-01.md](../prd/06-01-01.md)。阈值不锁。

| PRD | 任务 2 要证明的 core / seam | 留给任务 3 |
| --- | --- | --- |
| AC-34 | 三个入口经 main 分流到 `markdown.openFile`；非 `.md` 返回 `not_markdown`；打开 `.md` 后 `lib_` 记录数不变 | 入口的视觉与文案 |
| AC-35 | 相对路径图片解析、根目录越界判定、登记为资产、节点带 `assetId`；协议只服务已登记 `assetId`；越界读取次数为 0；远程图片不加载。`![[img]]` 的显示路径等 D-02 选定后才能把「经 `assetId` 显示」整句标成通过 | `MdImage` 在契约放宽后的显示 |
| AC-36 | 监视、去抖、`markdown.onFileEvent`、按 `revision` 判断重载、`close` 停止监视。去抖与 1 秒更新不写进断言 | 提示 / 横幅、滚动保持 |
| 单文件错态 | 返回 `not_found` / `permission_denied` / `decode_failed` / `too_large`，超限时 `truncated` | 文案与「未显示全部」的呈现 |
| AC-42 | 不在任务 2 | S-E |
| AC-45 | 本任务新增的监视去抖、越界、阈值、写入能力判定有经 seam 的 core 测试；UI 与 ui-kit 里没有这些判断 | — |
| AC-46 | 本任务的 adapters 无写入类 `fs` 导入；没有 `writeFile` 入口 | — |

不把 AC-34、AC-35、AC-36、AC-42、AC-45、AC-46 整句标成已通过。步骤 6、7、8 的进度只看「实际」列。步骤 8 不把 AC-35 的显示半句标成通过。

## 不做

- 任务 3 的 S-C 壳、大纲、最近分组 UI、错态文案、ReloadToast、删除横幅、S-E、DropZone / 空态文案。
- M3：打开文件夹、笔记库扫描、文件树、库内 wikilink 跳转、点亮「Markdown 笔记库」。M2 单文件只保留未解析链接的显示。
- M4 / M5：把 `MarkdownView` 接到译文、笔记、问答。
- 重做 `domain/parse/`（#154 已合入）。
- 写入、删除、改名用户的 `.md`（N-18）。不暴露 `writeFile`。
- 合入 #238，发版，关闭 #28。
- 改 `DESIGN.md`、`docs/design-principles.md`、`docs/design/**`（N-10）。
- 在本 PR 改 `packages/**`、`apps/**`、测试实现、`packages/contracts` 源码。
- 把 5 MB、300 ms、1 秒、720 写成已定验收数字（N-14、N-25）。

## 约束

- 单窗口、三场景。`.md` 打开后仍在「阅读」场景。
- renderer 无 `file://`。图片只走 `assetId` → `oi-asset://asset/<assetId>`。
- seam 不返回绝对路径。日志不记密钥、正文、绝对路径（[docs/arch/11.md](../arch/11.md)）。
- 只读。`getCapabilities` 恒 `{ canWrite: false }`。
- 单个 `.md` 不进「全部论文」，不写 `lib_`。
- UI 不解析 Markdown。解析只在 core。渲染复用任务 1 的 `MarkdownView`。
- 外链只放行 `http` / `https` / `mailto`，确认框属任务 3。
- 优先系统行为：文件对话框、拖入、最近列表沿用已有入口，不自造第二套打开控件。

## 决策记录（Decision Log）

只记会影响后续的决定。Wisdom 的决定写原话，并链到 [docs/approvals.md](../approvals.md) 对应行。Forge 的排序标「Forge 排序，非业主决定」。

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 「按推荐：三项都选 A。阅读用 S-C 独立壳；最近在文献库分组；单个 .md 不进全部论文、本批不点亮笔记库。先补 DESIGN，不开工实现，不合入 #238，不发版。」 | 放置。见台账 2026-12-06 17:11。原话是选项卡返回 value，不是手打全文。DESIGN 已由 #254 合入 | 2026-12-06 17:11 | Wisdom |
| 「按推荐：按此三步拆分，先开任务 1 的 Cloud Agent。任务 1 第一笔只提交执行计划和 20:19、21:25、23:38、00:53 批准行，审完计划再写实现。不合入 #238，不发版，不关 #28。不回写当前冻结 main。」 | 三步拆分。任务 2 是打开单个 `.md` 的 core / seam。见台账 2026-12-07 02:18 | 2026-12-07 02:18 | Wisdom |
| 「按你的推荐，先开任务 2 的规格计划，不开时限。」 | 启动规格计划，不派实现。见台账 2026-12-09 02:52。评论 7527584533 记录了这句。本行没有对照聊天卡片，不编造 widget 编号 | 2026-12-09 02:52 | Wisdom（评论所记；Loom 标 Forge 转述） |
| 「按推荐：批准 Loom 任务 2 原则检查结论；继续定稿 PRD/ARCHITECTURE/RULES（及执行计划）。不开实现，不开任务 3，不发版，不合入 #238，不关 #28。」 | 本文件的授权。见台账 2026-12-09 03:02 与评论 7527871439。卡片短标签不是原话 | 2026-12-09 03:02 | Wisdom |
| 单文件图片以打开文件所在目录为根。`../`、绝对路径、真实路径在根外的符号链接 → `outside_vault`，不读取 | 任务 1 计划把它留给任务 2，并要求标成 Forge 排序。Loom 澄清 1 同向。不满足 AC-35 的另一选项（只显示 alt、不登记）没有采用 | 2026-12-09 | Forge 排序，非业主决定 |
| 放宽 `MdImageRef.assetId`、新增 `MdFileEvent` 与 `packages/contracts/src/ipc/markdown.ts` 另开 contracts PR，先合入再实现。任务 2 不新增 `ResolvedLink` | RULES §2 契约先行。任务 1 计划已把放宽 `assetId` 与不新增 `ResolvedLink` 标成 Forge 排序。导航和 S-E 属任务 3 | 2026-12-09 | Forge 排序，非业主决定 |
| 任务 2 / 任务 3 按数据 vs 呈现分界，分界表见上文 | Loom 2026-12-09 的非阻断澄清。03:02 批准了该原则检查 | 2026-12-09 | Loom 结论，经 03:02 批准 |
| 宿主分流建议新建 `apps/desktop/src/main/open-target-router.ts`，markdown 装配建议新建 `markdown-wiring.ts` | `library-wiring.ts` 在基线 tip 上 502 行，超过建议 400。这是架构建议，不是已创建的文件，也不是业主点名的路径 | 2026-12-09 | Forge 排序，非业主决定 |
| 「D-07 用 Node 的 fs.watch」 | 监视只用 Node `fs.watch`，不引入 chokidar。见 [评论 7675429650](https://github.com/wisdom-km/open-immerse-v2/issues/255#issuecomment-7675429650) | 2026-12-13 23:54 | Wisdom |
| 「D-08 选方案 A：新建 apps/desktop/src/main/markdown-asset-protocol.ts，由 reading-asset-protocol.ts 做薄路由分发，并按此起草 T2-4 交接指令」 | 图片读取、根目录内 `realpath`、扩展名与魔数嗅探放在新文件。见 [评论 7832909613](https://github.com/wisdom-km/open-immerse-v2/issues/255#issuecomment-7832909613)。只定落点。不含 D-02、D-06，也不含直接合入 | 2026-12-18 14:57 | Wisdom |

### 未决（不要写成已定）

| # | 项 | 现状 |
| --- | --- | --- |
| D-02 | `![[img]]` 如何变成图片 | 未选定。A. core 后处理把指向图片的 embed wikilink 转成带 `assetId` 的 `image` 节点，解析器不动。B. 改已合入的 ui-kit，让 embed 走图片渲染。C. 任务 2 只登记、不显示。B 会动任务 1。在选定之前，不能把 AC-35 的 `![[img]]` 半句标成通过 |
| D-05 | `MdImageRef.reason` 是否进契约 | 方案 §3.3 有这组原因。现行契约没有。随契约 PR 定，不在本文件定 |
| D-06 | 扩展名是否含 `.markdown` | AC-34 写非 `.md` 返回 `not_markdown`。未决前只认 `.md` |

## 未核实

1. Electron 45.2.1 上 `webUtils.getPathForFile` 的运行时可用性。preload 已调用，本计划没有跑。
2. `oi-asset://` 的 Markdown 图片分支已在步骤 8 用 `respondToReadingAsset` 单测覆盖类型放行与魔数。没有经 Electron `protocol.handle` 发真实协议请求。
3. D-02、D-05、D-06 未决。D-07 已由 Wisdom 定为 Node `fs.watch`。D-08 已由 Wisdom 定为方案 A（评论 7832909613）。
4. 02:52 原话核对到了 Issue #255 评论 7527584533 的正文，没有对照聊天卡片。Loom 把它标为 Forge 转述。03:02 核对到了评论 7527871439 的正文；评论写明上引是 VALUE，卡片短标签不是原话。本计划没有 widget 编号，不编造。
5. `packages/features/markdown/README.md` 在 adapters 这一步改为写明已有 adapters，仍不从 `index.ts` 导出。
6. 菜单标签「打开…」与文献库主按钮「打开文件…」的措辞差。只记录。

## 证据链接

- `docs/evidence/262/commands.md`：T2-2 适配器这一步的命令和退出码。
- `docs/evidence/266/commands.md`：T2-3 宿主分流这一步的命令和退出码。
- `docs/evidence/267/commands.md`：T2-4 `oi-asset://` Markdown 图片分支这一步的命令和退出码。

## 自检

- [x] 影响 arch / prd 吗？影响。同一 PR 更新了 [docs/prd/08-01.md](../prd/08-01.md)、[docs/arch/04-05.md](../arch/04-05.md) §4.5.9、[docs/arch/09.md](../arch/09.md)、[RULES.md](../../RULES.md) N-25，以及两份索引里的标题链接。compare-spec-bytes 只追加唯一替换。不改 `DESIGN.md`、`docs/design/**`、`docs/design-principles.md`。不改产品代码。
