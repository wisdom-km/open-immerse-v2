# 执行计划

超过 300 行，或跨模块，才复制本模板。跨模块指改动落到多于一个切片，或同时落到 TS 与 worker（[ARCHITECTURE.md](../../ARCHITECTURE.md) §4.2）。复制为 `docs/exec-plans/<分支名>.md`。第一笔提交只有该文件。Forge 审查通过之前不写实现。小任务不用本模板，在 PR 描述写三行现状理解。

计划必须自包含：只读这一份文件就能接手，不依赖聊天记录。引用规格时写节号并链接到文件。目录用途、命名和何时必写见 [README.md](README.md)。

本文件是 `feature/m2-255-md-reader-ui-plan` 的计划。基线是 official main `6131d6f43ec44c2043da6c02d54269c32337b406`（`git rev-parse origin/main`；PR #267 与 PR #268 都已合入）。不要回写该 tip。PR #268 只改 `tools/` 的两条门禁测试和 `docs/evidence/268/commands.md`，下面引用的产品文件与该提交的父提交 `2a81792b6c6f270406c0d990c9eb4605868dcb54` 相同。行号在这个基线上自己核对过。

跟踪 [Issue #255](https://github.com/wisdom-km/open-immerse-v2/issues/255)。本计划只覆盖任务 3：单文件 Markdown 的阅读壳，以及壳所依赖、任务 2 还没送到 renderer 的 seam。本文件写完并开 Draft 之后停。没有另一次明确授权之前，不写产品代码，不改契约源码，不开始 T3-0 及以后的实现子切片。不发版，不合入 #238，不关 #28。

Wisdom 2026-12-18 17:17 批准本计划的交接稿并授权只产计划、只开 Draft（[评论 7836036821](https://github.com/wisdom-km/open-immerse-v2/issues/255#issuecomment-7836036821)）。这不是实现授权。D-02 与 D-06 的落定在 [评论 7835658013](https://github.com/wisdom-km/open-immerse-v2/issues/255#issuecomment-7835658013)。这两条评论还没有记进 [docs/approvals.md](../approvals.md)。本单按交接指令不改台账。未入台账的句子，后续同步之前不能当成 [README.md](README.md) 所说的「已批准」。

任务 1 的记录留在 [feature-m2-255-md-view-uikit.md](feature-m2-255-md-view-uikit.md)。任务 2 的记录留在 [feature-m2-255-md-open-core-plan.md](feature-m2-255-md-open-core-plan.md)。本单不改那份计划。

## 现状理解

实现的 agent 写。Forge 改正这一节。写仓库里已有的行为、相关的节、还没做的部分。下列事实按 main `6131d6f` 核对。没跑过的调用标未核实。

- 产品是英文学术 PDF 的中文对照阅读。本任务是 M2 单文件 `.md` 的阅读界面。放置已定（2026-12-06 17:11，三项 A）：阅读用 S-C，挂在已有「阅读」场景；最近在文献库分组；单个 `.md` 不进「全部论文」，本批不点亮「Markdown 笔记库」。见台账该行。
- 任务 1 已合入。`packages/ui-kit/src/markdown/markdown-view.tsx` 216 行。`MdImage`（`md-image.tsx` 第 4–6 行）只把 alt 放进 `<span>`，不设 `src`。同文件 `FormulaCrop` 第 14–19 行在裁图上使用 `oi-asset://asset/<assetId>`。`MdLink`（`md-link.tsx` 第 8–20 行）无论有没有 `onLink` 都是 `<span>`；有 `onLink` 时只在点击时调用，不能用 Tab 聚焦，也没有键盘处理。`MarkdownView` 已把 `onLink` 传给 `MdLink`（`markdown-view.tsx` 第 58–60 行），图片节点交给 `MdImage`（第 63、162 行），wikilink 只显示 `alias ?? target`（第 66–67 行）。`apps/desktop/package.json` 没有 `@oi/ui-kit`。
- 任务 2 的 core 与宿主分流已在 main 上。`packages/features/markdown/src/` 有 `domain/`、`application/`、`adapters/`，没有 `src/ui/`。`markdown.openFile` 等六条描述符都是 `expose: false`：`packages/contracts/src/ipc/markdown.ts` 第 446、461、473、485、497、507 行。第 437 行注释写「接线前不进生成文件」。`tools/codegen/preload-descriptors.mjs` 第 13 行只保留 `expose` 为真的描述符。`apps/desktop/src/preload/oi.generated.ts` 全文没有 `markdown`。
- 打开响应是 `{ source, doc }`（`ipc/markdown.ts` 第 354–360 行）。`MdDocumentWindow` 没有 `title`，也没有 `truncated`（`packages/contracts/src/markdown.ts` 第 146–153 行）。`toWindow` 丢掉 title（`read-file.ts` 第 186–199 行）。`LoadedMarkdown.truncated` 与 `OpenedMarkdownFile.truncated` 在用例结果里（`read-file.ts` 第 35–40 行；`open-file.ts` 第 39–44 行），IPC 响应不含它。用例结果也没有文件名。`renderMarkdown` 的 title 是第一级标题的文字，没有则为空串（`render-markdown.ts` 第 21–24 行）。
- 经文献库通道打开时，只有 PDF 导入的结果原样返回。Markdown 成功、`not_markdown`、失败和取消对话框都变成 `cancelled`（`open-target-router.ts` 的 `libraryReply` 第 209–214 行，`libraryCancelled` 第 216–218 行）。`OpenRouteResult` 在第 23–28 行。`last` 的类型在第 37 行，方法在第 69–71 行。文献库 UI 把 `cancelled` 显示成空串（`packages/features/library/src/ui/messages.ts` 第 3–4 行）。非 PDF 文案仍是「只支持 PDF」（同文件第 6 行）。空态是「把论文 PDF 拖到这里」（`library-empty.tsx` 第 11 行）。拖入中是「松开以导入 PDF」（`drop-overlay.tsx` 第 4 行）。
- `markdown.openFile` 的请求可以带可选 `recentId`（`ipc/markdown.ts` 第 367–372 行）。路由器接受 `{ kind: "recent" }`（`open-target-router.ts` 第 21、105、187 行）。`openRecent` 只在 main 的路由器和 desktop 测试里出现，没有暴露给 renderer 的通道。
- 最近端口只有 `list` / `remember` / `resolve`（`recent-store.ts` 第 18–24 行）。`sqlite-md-recent-store.ts` 第 27–37 行没有删除。全仓 `*.ts` / `*.tsx` 没有 `revealInFolder`，也没有 `openExternal`。`showItemInFolder` 在 `diagnostic-host.ts` 第 50 行，用于诊断文件夹。
- `readFile` 用例存在，`markdown-wiring.ts` 第 123–129 行装配了它。`ipc/markdown.ts` 没有 `markdown.readFile` 通道。文件事件在第 111–113 行被丢掉，注释写「这一步不推给 renderer」。
- `MdDocument.links` 的类型是 `readonly []`（`markdown.ts` 第 142 行）。行内 `link` 只有 `destination`（第 57–61 行）。契约测试断言不存在 `ResolvedLink`（`ipc-markdown.test.ts` 第 488–492 行），并断言窗口类型上没有 `links`（第 475–477 行）。`markdown-document.test.ts` 第 53 行把 `links` 锁成 `readonly []`。
- `![[...]]` 在解析器里是 `wikilink` 且 `embed: true`。`image-ref-extract.ts` 第 24–27 行写「D-02 未决：`![[img]]` 仍是 wikilink」。解析器已把 target、alias、heading 拆开（`wikilink-syntax.ts` 第 31–37 行）。单文件图片分类已有 `remote_blocked`（`single-file-root-policy.ts` 第 47、80 行）。扩展名判定只认字面 `.md`，`.markdown` 与 `.MD` 都不是（`md-file-kind.ts` 第 1–8 行；路由器第 46–55 行）。
- renderer 只有文献库、PDF 阅读、设置三个场景（`shell.tsx` 第 99–145 行，共 266 行）。返回文献库是工具栏按钮「返回文献库」（`reader` 的 `copy.ts` 第 5 行，`reader-screen.tsx` 第 269–270 行）和菜单项「返回文献库」（`library-menu.ts` 第 27、39 行，没有加速键）。`shell.tsx` 第 160–161 行：菜单「返回文献库」走离开阅读；Alt+← / ⌘[ 走阅读位置的后退，不离开场景。设置里的 Esc 关闭设置（`settings-screen.tsx`）。文献库「最近」与「全部论文」共用 `library-table.tsx`（104 行），没有分组、没有行「⋯」、没有丢失态。左导航只有「最近」和「全部论文」（`library-nav.tsx` 第 5–8 行）。行点击只选中，双击或 Enter 才调用 `onOpen`（`library-table.tsx` 第 69–74、92–104 行）。右键被 `preventDefault`（第 75、88–90 行）。
- 热点与装配的行数：`library-wiring.ts` 533 行，`markdown-wiring.ts` 286 行，`shell.tsx` 266 行，`slots.ts` 3 行，`composition-root.ts` 36 行。CSP 的 `img-src` 已包含 `oi-asset:`（`csp.ts` 第 3 行）。
- 验收在 [docs/prd/06-01-01.md](../prd/06-01-01.md)（AC-34、AC-35、AC-36、AC-42、AC-45、AC-46）。时延在 [docs/prd/06-02.md](../prd/06-02.md) 的 QM-15，目标栏仍是待定标。落点在 [docs/arch/04-05.md](../arch/04-05.md) §4.5.2–§4.5.5 与 §4.5.9，以及 [docs/arch/09.md](../arch/09.md)。里程碑指针在 [docs/prd/08-01.md](../prd/08-01.md)。界面在 [DESIGN.md](../../DESIGN.md) §3.8.1、§4.4、§4.5.1a、§4.5.2、§4.5.3，以及 [docs/design/md-reader.md](../design/md-reader.md) 的 S-B、S-C、S-E。原则在 [docs/design-principles.md](../design-principles.md) 的 P5、P7、§3、§4。
- 待定标与待审批的数字不进入验收，也不写进将来的测试断言：单文件大小上限（方案建议 5 MB）、文件事件去抖（方案建议 300 ms）、外部修改到界面更新（QM-15 建议 ≤ 1 秒）、内容最大宽（DESIGN 写约 720，数值待审批）。md-reader 写加载超过 200 ms 显示骨架。本计划不把 200 ms 写成断言门槛。

还没做，并且要等本计划审查通过、另一次实现授权、以及 T3-0 契约合入之后才做的部分：

- 把六条 markdown 通道暴露给 preload，把打开结果、文件名、`truncated`、链接类别送到 renderer。
- 最近项移除、`revealInFolder`、`openExternal`、`markdown.readFile`、文件事件推送。
- D-02 方案 A：core 后处理把指向本地图片的 embed wikilink 转成带 `assetId` 的 `image` 节点。
- S-C 壳、文献库两组最近、DESIGN 已定的四句文案、外链确认框、`MdImage` / `MdLink` 的显示补齐。
- Windows 真机上的 Electron `protocol.handle` 与 `MdImage` 端到端。

## 任务 2 / 任务 3 分界

Loom 2026-12-09 按「数据 vs 呈现」划分。03:02 批准了该结论。任务 2 已经把读盘、监视、`md_recent`、分流和 `oi-asset://` 的图片类型分支做进 main。下面左列是任务 2 已经落地、以及仍卡在 main 里的数据。右列是任务 3 要画出来的界面。G1–G8 属于左列还没送到 renderer 的部分，排进任务 3 的前置子切片，理由见下一节。

| 项 | 任务 2 已有的数据，或仍停在 main 的数据 | 任务 3 的呈现 |
| --- | --- | --- |
| 打开 | main 按扩展名分流。文献库通道把 Markdown 结果折成 `cancelled` | 成功则进入 S-C；失败就地显示。renderer 不按扩展名分流 |
| 拖入与空态 | 非 `.md` 且非 PDF 在 main 得到 `not_markdown`，UI 看不到这个码 | 文案改成 DESIGN 已写的三句 |
| 最近 | `listRecent` 有文件名、文件夹名、`recentId`，通道未暴露；没有移除 | 两组列表、丢失态、行「⋯」 |
| 正文 | `MdDocumentWindow` 与图片 `assetId`。`![[img]]` 仍是 wikilink。title 与 `truncated` 没过 IPC | S-C 接 `MarkdownView`；「未显示全部」；图片显示等 T3-5 |
| 外部修改 | 用例会发 `MdFileEvent`，wiring 丢掉 | 就地「已重新载入」；删除则顶部横幅 |
| 外链 | 没有链接类别，没有 `openExternal` | S-E，确认后交 main |
| 返回 | PDF 已有「返回文献库」按钮和菜单项 | S-C 沿用这套。Esc 只关弹层 |

## G1–G8 归属

这八项是 Loom 原则检查里的 seam 缺口。按 2026-12-09 的数据 / 呈现分界，它们属于任务 2 的数据面：没有它们，界面要么看不见打开结果，要么得自己猜文件名、截断、链接类别和文件是否还在。任务 2 的实现单没有把这些字段和通道暴露出去。评论 7835658013 的落定决议要求在任务 3 里按契约先行补齐，而不是先改 DESIGN。所以它们排成任务 3 的前置子切片：先合入契约，再补 core 与 main，然后才画 S-C 和最近列表。不把它们写回任务 2 计划的「实际」列。那个回填留给以后的实施单或单独的文档同步。

| # | 缺口 | 切片 | 建议落点 | 子切片 | 要改契约 |
| --- | --- | --- | --- | --- | --- |
| G1 | 六条描述符 `expose: false`，preload 没有 markdown 通道 | contracts，然后 desktop | `ipc/markdown.ts` 的六条 `expose`；生成文件只经 codegen | T3-0 改描述符；T3-2 注册处理器 | 是 |
| G2 | 文献库通道把 Markdown 的成功、`not_markdown`、失败都回成 `cancelled` | contracts + desktop main | 打开结果的响应形状见 T3-0。main 的改动落在 `open-target-router.ts` 已有的 `libraryReply`，不在 renderer 按扩展名分支 | T3-0 定形状；T3-2 送出结果 | 是 |
| G3 | 打开结果没有文件名和 title | contracts + markdown core | IPC 成功体在 `doc` 旁增加 `fileName` 与 `title`。不给 `MdDocumentWindow` 加必填字段，避免 T3-0 合入后 `toWindow` 无法类型检查 | T3-0 定字段；T3-1 从已有 title 和 `baseName` 填上 | 是 |
| G4 | `truncated` 不过 seam | contracts + markdown core | 与 G3 相同，放在 IPC 成功体上，open 与 read 都带 | T3-0；T3-1 把用例里已有的 `truncated` 抄到 seam 结果 | 是 |
| G5 | 不能移除最近项；没有 `revealInFolder` | contracts + markdown core + desktop main | 新命令 `markdown.removeRecent`、`markdown.revealInFolder`。端口 `recent-store.ts` 增加移除。main 用 `shell.showItemInFolder`。响应 `void`，不含路径 | T3-0；T3-1 的移除用例；T3-2 的显示文件 | 是 |
| G6 | renderer 不能按 `recentId` 打开 | contracts + desktop。请求形状已经有 | 暴露 `markdown.openFile`。文献库行把 `recentId` 交给这条命令，不把路径交给 renderer | T3-0 暴露；T3-2 注册；T3-3 做行点击 | 是（只把 `expose` 改为真） |
| G7 | 文件事件不推 renderer；没有 `markdown.readFile` | contracts + desktop。用例已有 | 新命令 `markdown.readFile`；事件描述符 `expose: true`。wiring 把现有 `onFileEvent` 推到窗口 | T3-0；T3-2。T3-1 只在 read 结果上补 G3/G4 的字段 | 是 |
| G8 | 没有链接类别；没有 `openExternal`；`destination` 原样到 renderer；`MdLink` 不能聚焦 | contracts + markdown core + desktop。`MdLink` 的键盘见 T3-5，本表不决定 | 新类型 `ResolvedLink`（或同信息的另一名字）。core 只放行 `http` / `https` / `mailto`。新命令 `markdown.openExternal`，main 再查一次协议 | T3-0 定类型和命令；T3-1 分类；T3-2 调系统浏览器；显示与键盘等 T3-5 | 是 |

G5 的丢失态还要一个列表字段：现在 `listRecent` 不检查文件是否还在。UI 不能自己去 stat。T3-0 在最近项上增加 `missing`（布尔）。T3-1 在 core 里判断文件是否不存在，seam 仍不返回路径。打不开和没有权限沿用打开时的错态，不在列表里都标成丢失。这是 Forge 排序，不是业主点名的字段名。

## 计划 / 实际

计划列在开工前填。实际列与证据在做完后填。实际列写「未做。未授权」的步骤没有实现授权。

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 本文件。不改任务 2 计划，不改规格，不改产品代码 | 本提交 | `docs/evidence/269/commands.md` |
| 2 | 停。等 Forge 审查本计划，并等 Wisdom 另一次明确授权。没有那次授权，不开始任何实现子切片 | 未做。未授权 | — |
| T3-0 | 契约先行，单独 PR，先合入 | 未做。未授权 | — |
| T3-1 | seam / core 数据补齐，含 D-02 方案 A | 未做。未授权 | — |
| T3-2 | desktop main / preload 接线 | 未做。未授权 | — |
| T3-3 | 文献库「最近」两组与打开入口 | 未做。未授权 | — |
| T3-4 | S-C 单栏阅读壳 | 未做。未授权 | — |
| T3-5 | `MdImage` / `MdLink` 的显示。是否允许改这两个文件，等 Wisdom / Forge 决定 | 未做。未授权 | — |
| T3-6 | Windows 真机端到端。只加验收证据 | 未做。未授权 | — |

依赖顺序：T3-0 合入之后，T3-1 与 T3-2 可以并行。这两笔合入之后，T3-3 与 T3-4 可以并行，但 `shell.tsx` 只由 T3-4 改。T3-5 的位置等决定后再插入，不挡 T3-0 到 T3-2。T3-6 在 T3-3、T3-4、以及已决定的 T3-5 之后。同时活跃的 feature 分支不超过 3 个。建议批次：第一批只有 T3-0；第二批 T3-1 与 T3-2；第三批 T3-3 与 T3-4。T3-5、T3-6 各自单独一批。

一个实现 PR 只动一个切片（RULES §2）。契约 PR 先合入。`apps/desktop` 若必须和某个 feature 切片同 PR，那一笔要写明为什么不能再拆。本计划不预写那次的不拆理由。下面各节的「允许改动」是建议范围。

## 子切片

### T3-0 契约

目标：把任务 3 缺的输入和结果定成契约。生成文件只经 `pnpm codegen`，不手改（N-09）。

要定的形状：

- 六条现有描述符改为 `expose: true`：`markdown.openFile`、`markdown.openFileDropped`、`markdown.close`、`markdown.listRecent`、`markdown.getCapabilities`、`markdown.onFileEvent`。
- 打开与重载的成功体在 `doc` 旁边增加 `fileName`、`title`、`truncated`。`fileName` 是文件名，不是路径。`title` 用已有的文档 title。不给 `MdDocumentWindow` 增加必填字段。`toWindow` 在本 PR 合入后必须仍能通过类型检查。
- 新命令 `markdown.readFile`。输入 `{ source }`，成功体与打开相同的显示字段，不含绝对路径。错误码沿用打开侧已有的单文件码。
- 新命令 `markdown.removeRecent`。输入 `{ recentId }`，成功体为空。只从列表去掉，不删磁盘文件。
- 新命令 `markdown.revealInFolder`。输入 `{ fileId }`，成功体为空。规格已点名这条（[docs/arch/04-05.md](../arch/04-05.md) §4.5.3）。
- 新命令 `markdown.openExternal`。输入 `{ url }`，成功体为空。main 再次只放行 `http` / `https` / `mailto`。
- 链接类别。UI 不根据 `destination` 判断能不能打开。建议类型（Forge 排序，不是业主点名的标识符）：

```ts
type ResolvedLink =
  | { readonly kind: "external"; readonly url: string; readonly raw: string }
  | {
      readonly kind: "inactive";
      readonly raw: string;
      readonly reason:
        | "relative"
        | "wikilink"
        | "unsupported_scheme"
        | "anchor";
    };
```

`external` 只用于 `http` / `https` / `mailto`。相对路径、`[[链接]]`、其他协议都是 `inactive`，M2 只显示，不跳转。`anchor` 只标记同文件的 `#标题`，不表示已经决定要滚动。M3 的笔记跳转和库内 PDF 跳转不放进这个类型。`MdDocument.links` 从 `readonly []` 放宽为 `readonly ResolvedLink[]`。`links: []` 仍然能赋给这个类型，所以 `render-markdown.ts` 与 ui-kit 测试夹具不用在本 PR 里改。契约测试 `markdown-document.test.ts` 第 53 行要改。窗口类型继续没有 `links`（现有断言第 475–477 行可以保留）。类别数组放在 IPC 成功体上，与 `doc` 并列。不改行内节点的 `destination` 字段，解析器不用动。

- 打开结果如何到 renderer（G2、G6）。Forge 排序：不改 renderer 去看扩展名。`library.import` / `library.importDropped` 的成功体继续只表示文献库条目。Markdown 成功、`not_markdown` 和 Markdown 失败不再折成 `cancelled`。建议在文献库响应上增加一个不含路径的互斥结果，例如 `{ kind: "markdown" }` 只表示「这次不是 PDF 导入」，真正的文档走暴露后的 markdown 结果。更具体的字段名在契约 PR 里定，本文件不把它写成已定标识符。这一笔很可能要改 `packages/contracts/src/ipc/library.ts`。那是契约 PR 里的第二个 IPC 文件，仍然是 contracts 这一刀，不带 feature 实现。文献库 UI 只在结果仍是文献库条目时走原来的「已加入文献库」。`not_markdown` 到达 UI 之后，文案用 DESIGN 的「只支持 PDF 和 .md」。扩展名像 PDF、内容不是 PDF 的既有 `not_pdf`，本计划不改它的句子。
- 最近项增加 `missing: boolean`。不返回路径。
- 不新增 `markdown.writeFile`。不把 `MdImageRef.reason` 写进契约（D-05 未决）。

允许改动：`packages/contracts/src/ipc/markdown.ts`，必要时 `packages/contracts/src/markdown.ts` 与 `packages/contracts/src/ipc/library.ts`，`packages/contracts/test/`，以及 codegen 生成的 preload / 注册表。不改 `packages/features/**`，不改 `apps/desktop/src/**` 里手写的文件。

依赖：无。

验收：契约测试覆盖新命令、新字段、链接类别、成功体不含绝对路径、`ResolvedLink` 已导出。`pnpm codegen` 之后 `git diff --exit-code`。`pnpm check`。contracts 的非生成改动若超过 200 行，PR 描述写明不拆的理由（G12）。不需要 Windows 真机。

对应：AC-34 的结果能被 UI 分辨；AC-35 的 `truncated` 与图片节点仍只带 `assetId`；AC-42 的协议类别；AC-45 的「规则不在 UI」所需要的输入。不把这些 AC 整句标成通过。

### T3-1 seam / core 数据补齐与 D-02 方案 A

目标：契约里的新字段和命令在 markdown core 里有用例。解析器目录 `domain/parse/` 不动。已合入的 `@oi/ui-kit` 不动。

- 打开与重载的用例结果带上 `fileName`（已有 `baseName`）、`title`（已有的第一级标题或空串）、`truncated`（用例里已有，抄到 seam 结果）。
- `recent-store` 增加移除。SQLite 只删 `md_recent` 的一行。不调用删除文件的 API（N-18）。
- `listRecent` 填 `missing`。只有明确不存在才为真。
- `readFile` 继续用现有用例，成功体带上与打开相同的显示字段。不在 UI 里做第二次解析。
- 链接类别在 core。只放行 `http` / `https` / `mailto`，其他协议是 `unsupported_scheme`。相对链接和 `[[链接]]` 是 `inactive`。同文件 `#标题` 标成 `anchor`，不实现滚动。建议新文件 `domain/link-scheme.ts`。不在本批实现 [docs/arch/04-05.md](../arch/04-05.md) §4.5.2 的 `link-resolve.ts`：那个文件还包含笔记库文件名匹配和库内 PDF，属于 M3。
- D-02 方案 A。在 core 后处理里，把指向本地图片的 embed wikilink 转成 `image` 节点，再交给已有的 `imageDestinations` / `applyImageBindings`。建议新文件 `domain/embed-image.ts`。alt 规则（Forge 排序；评论没有另给一句 alt 原文）：
  - `![[img]]`：`destination` 用 target，alt 用 target 的文字。
  - `![[img|别名]]`：`destination` 仍用 target，alt 用别名。别名是空串时回落到 target。别名不参与路径。
  - 带 `#` 的 embed 不转成图片，仍是 wikilink 文字。这避免把未决的锚点做成图片尺寸或标题。
  - 笔记嵌入和 PDF 嵌入保持 wikilink。只有已有图片分类认为是本地图片、缺失的图片、或远程图片时才转成 `image`。远程保持 `assetId: null`，不发请求。登记成功才写 `assetId`。
  - 不改 `domain/parse/`。实现时把 `image-ref-extract.ts` 第 24–27 行的「D-02 未决」改成指向这个后处理。

允许改动：`packages/features/markdown/src/application/`、`adapters/`、`domain/`（不含 `domain/parse/`），以及 `packages/features/markdown/test/`。不改 ui-kit，不改 desktop。

依赖：T3-0 已合入。

验收：`test/core` 覆盖 AC-35 的 `![[img]]` 半句（转成带 `assetId` 的 image，或按上面的规则保持 wikilink）、链接类别、移除最近项不删文件、seam 结果里绝对路径出现次数为 0。断言不锁 5 MB、300 ms、1 秒、720 px。`pnpm check`。不需要 Windows 真机。不把 AC-35 的「显示」半句标成通过。

对应：AC-35 的数据半句，AC-42 的协议判定，AC-45，AC-46。

### T3-2 desktop main / preload 接线

目标：暴露的通道有处理器；文献库那一次打开的 Markdown 结果能到 renderer；文件事件推到窗口；`revealInFolder` 与 `openExternal` 由 main 执行。preload 只使用生成文件。

- 新建职责单一的文件注册 markdown 通道，例如 `apps/desktop/src/main/markdown-ipc.ts`。不要把第二种职责堆进 `library-wiring.ts`（533 行）或 `markdown-wiring.ts`（286 行）。
- `open-target-router.ts` 的 `libraryReply` 按 T3-0 的结果形状返回，不再把 Markdown 折成 `cancelled`。分类仍只在 main。
- 第 111–113 行的空 `onFileEvent` 改为推给发起打开的窗口。载荷用已有的 `MdFileEvent`，不含路径。
- `revealInFolder`：main 用会话里已有的路径调用 `shell.showItemInFolder`。路径不进 IPC 响应，不进日志。
- `openExternal`：main 再查一次，只放行 `http` / `https` / `mailto`，然后交给系统浏览器。`file:`、`javascript:`、`data:` 不打开。
- 生成的 preload 只来自 codegen。不手改 `oi.generated.ts`。

允许改动：`apps/desktop/src/main/` 的新文件、`open-target-router.ts` 的回复映射、`markdown-wiring.ts` 里把事件从「丢掉」改成「交给新文件」的薄接线，以及 `apps/desktop/test/`。若 `shell.tsx` 还要等 T3-4，本步不改 renderer 场景。

依赖：T3-0 已合入。与 T3-1 只通过契约耦合，可以并行。T3-2 在 T3-1 未合入时，新字段可以先按契约的空值或失败码返回，但不要编造文件名。若并行，PR 描述写明哪些字段要等 T3-1。

验收：desktop 测试覆盖通道已注册、Markdown 结果不再是 `cancelled`、`not_markdown` 能到达调用方、事件推送不含路径、外链协议被拒绝、响应与日志不含绝对路径。`pnpm check`。不需要 Windows 真机。

对应：AC-34 的三条入口在 main 侧能把结果交出去；AC-42 的「确认后由系统浏览器打开」里，本步只做 main 的放行，确认框在 T3-4。

### T3-3 文献库「最近」分组与打开入口

目标：文献库「最近」里能看见两组，并能从 Markdown 行进入以后的 S-C。单个 `.md` 不进「全部论文」。

- 分组标题逐字为「最近 PDF」和「最近本地 Markdown」（DESIGN §4.5.3）。
- 图标区分两组。只显示文件名。不显示绝对路径，不显示文件夹的绝对路径。文件夹名若要显示，只用 seam 已给的 `folderName`。
- Markdown 行进入 S-C：调用暴露后的 `markdown.openFile({ recentId })`，或调用壳传入的回调。文献库 UI 不 import `@oi/feature-markdown`。
- 行「⋯」只有「打开」「从列表移除」「在文件管理器中显示」。没有「删除文献」。移除调用 `markdown.removeRecent`。显示文件调用 `markdown.revealInFolder`。
- 丢失态：`missing` 为真时行灰显，状态「找不到文件」，并保留「从列表移除」。不弹系统对话框。
- 空态改为「把 PDF 或 .md 拖到这里」。拖入中改为「松开即可打开」。`not_markdown` 改为「只支持 PDF 和 .md」。三句都逐字比对。既有 `not_pdf` 的句子本步不顺手改掉。
- 左导航不增加点亮的「Markdown 笔记库」。不渲染「打开所在文件夹为笔记库」。

`shell.tsx` 本步不改。`LibraryApp` 用可选 props 接收 Markdown 最近项和打开回调。缺省时组为空，现有壳仍能编译。壳把回调接上的那几行归 T3-4，避免两个 PR 同时改 `shell.tsx`。因此本步合入后，真机上的分组要等 T3-4 传入数据才看得到。组件测试自己传入数据。

允许改动：`packages/features/library/src/ui/` 及其测试。不改 library core，不改 markdown core，不改 `shell.tsx`。

依赖：T3-0、T3-2 已合入。数据字段依赖 T3-1 的 `missing` 与文件名；测试可以用假数据先做呈现。

验收：组件测试逐字比对上面的 DESIGN 文案（UIX-11、UIX-13）。DOM 与渲染结果里 `file://` 为 0。不需要 Windows 真机。

对应：AC-34 的最近入口与「不进文献库」的呈现；UIX-11、UIX-13。UIX-01 仍是一个主窗口。

### T3-4 S-C 单栏 Markdown 阅读壳

目标：在已有「阅读」场景里显示单栏 Markdown。不开第四个场景，不开新窗口，不做标签页。md-reader §2 的「标签页」只作旧句记录。

顶栏：返回文献库、文件名、「只读」、大纲开关、⋯ 里的「在文件管理器中显示」。返回用 PDF 阅读器已有的工具栏按钮和菜单项「返回文献库」。不把 Esc 做成返回文献库。Alt+← 与 ⌘[ 今天在 PDF 里是位置后退（`shell.tsx` 第 161 行），S-C 不把它们改成返回。UIX-16 还写了这两个键和设置里的 Esc。与现状的差别见「未决」，本步不改 PDF 的键。

正文：居中栏接 `MarkdownView`（DESIGN §4.5.1a、UIX-46、UIX-47）。不把栏宽断言写成 720。样式新建独立 CSS，不写进 PDF 的 `reader.css`。

大纲：用窗口里已有的 `outline`。点大纲标题滚动到当前文档里的标题。这是大纲控件，不是正文里的 `#标题` 链接。后者仍未决。

状态：

- 空文件，块数为 0：「此文件没有内容」。
- 加载：显示骨架。不把 200 ms 写成断言。
- 错态就地显示，不用 toast（P5）。`not_found`、`permission_denied`、`decode_failed`、`too_large` 要能区分。md-reader §4.3 只写了错误码，没有各给一句中文。本步不自造句子。开工前若 DESIGN 仍没有逐字文案，停下问 Loom（N-10）。
- `truncated` 为真时可见「未显示全部」。
- 外部 `modified`：调用 `markdown.readFile`，用返回的文档替换，保持滚动（AC-36：偏差不超过一屏）。就地一行「已重新载入」，`role=status`，不浮出。不采用 md-reader 的「右下角轻提示 3 秒」。UI 不去抖，不比较文件大小。是否需要替换以 core 的 `revision` 为准；UI 不另写一套重载条件。
- `deleted` 或 `renamed`：顶部横幅「文件已被移动或删除」，保留最后内容。
- 图片：本步把 `MarkdownView` 接上，不改 `md-image.tsx`。`assetId` 非空时要显示 `oi-asset://asset/<assetId>`、失败时要占位，这两句依赖 T3-5。T3-5 未决定前，本步不宣称 AC-35 的显示半句通过。
- 外链：seam 的 `kind` 为 `external` 时打开 S-E。框内显示完整 URL。默认焦点在「取消」。Esc 关闭并把焦点还给触发的链接。确认后调用 `markdown.openExternal`。按钮按平台约定：取消在左，主操作「在浏览器中打开」在最右，单层卡片（UIX-48）。`inactive` 与 `anchor` 只显示，不打开 S-E，不滚动。
- 不出现编辑按钮。不实现写入。

允许改动：新建 `packages/features/markdown/src/ui/` 及测试，新建独立 CSS。`shell.tsx` 与 `slots.ts` 只做薄接线：挂上 S-C，并把 T3-3 的可选回调接上。`slots.ts` 与 `composition-root.ts` 的改动不超过 30 行（G11）。不改 `markdown-view.tsx`，不改 `md-image.tsx`，不改 `md-link.tsx`。

依赖：T3-0、T3-1、T3-2 已合入。与 T3-3 并行时不改同一批 library 文件；`shell.tsx` 等 T3-3 的可选 props 合入后再接。可以先写 `src/ui/` 的组件测试，壳的接线另作这一笔里的后半，只要还是同一个 PR、同一切片边界。壳接线若必须等 T3-3，就在 T3-3 合入后把接线补进 T3-4，不另开第三个切片。

验收：组件测试覆盖文案、「已重新载入」的 `role=status`、外链框的默认焦点与 Esc、键盘能到达顶栏和确认框里已有的按钮。DOM 中 `file://` 为 0。`pnpm check`。不需要 Windows 真机。

对应：AC-34 的打开后进入阅读场景，AC-36 的重载与横幅，AC-42 的确认框，AC-46 的没有写入入口，UIX-01、UIX-16（在未决的快捷键范围内）、UIX-17（新命令要出现在菜单里）、UIX-46、UIX-47、UIX-48。

### T3-5 `MdImage` / `MdLink` 的显示

这一项没有决定。下面只记录现状、选项和代价。计划不选其中一条。

现状：`MdImage` 只显示 alt。`MdLink` 是不能聚焦的 `<span>`。`MarkdownView` 已经把点击回调设成 `(destination: string) => void`，并且本批不得修改 `markdown-view.tsx`。因此在不改那个文件的前提下，点击回调拿不到 `ResolvedLink`，只能拿到 `destination` 字符串。

选项：

| 选项 | 做法 | 代价 |
| --- | --- | --- |
| A | 允许改 `md-image.tsx` 与 `md-link.tsx`，不改 `markdown-view.tsx`。`assetId` 非空时用 `oi-asset://asset/<assetId>`。失败或 `assetId` 为空时显示占位，不拼路径。`MdLink` 改成能 Tab 聚焦的控件，Enter / Space 调用已有的 `onLink`。协议判断仍不写在这两个文件里 | 要改任务 1 已合入的叶子组件，并补 ui-kit 测试。壳的 `onLink` 只能用 `destination` 去查找 seam 已经给出的 `ResolvedLink`。这是按字符串找已分类的结果，不是 UI 再解析协议。两条链接的 `destination` 相同时要定哪一条。若这种查找也不允许，A 做不到外链确认 |
| B | 不改 ui-kit。S-C 自己画图片和链接 | 等于另写一套渲染。与 ARCHITECTURE §4.5.4、RULES §5 第 13 条「显示 Markdown 一律用 `MarkdownView`」冲突 |
| C | 只改 `md-image.tsx`，链接保持 `<span>` | 图片有机会显示。外链不能用键盘打开，不满足 [docs/design-principles.md](../design-principles.md) §4 的键盘基线，AC-42 的确认也做不完整 |
| D | 同时允许改 `markdown-view.tsx` 的 `onLink` 签名，把类别或下标传出来 | 超出本批「不得修改 `MarkdownView`」。需要另一次明确批准 |

T3-4 不依赖本项也能画出顶栏、正文和确认框的空壳。AC-35 的显示和链接的键盘可达，在本项决定之前不标通过。

允许改动：待决定。依赖：决定本身不依赖代码；若选 A 或 C，实现在 T3-4 的组件用法定下来之后。不需要 Windows 真机。对应：AC-35 的显示半句，AC-42 的可操作确认，§4 键盘。

### T3-6 Windows 真机端到端

目标：在 Windows 真机上把任务 3 的可见行为走一遍。只新增验收证据，不改产品代码。Box 通过不能代替真机。

要看的：

- 菜单「打开…」/ Mod+O、拖入、最近列表，三种方式打开 `.md` 都进入 S-C。
- 「最近 PDF」与「最近本地 Markdown」两组。单个 `.md` 不在「全部论文」。
- 图片经真实 Electron `protocol.handle` 的 `oi-asset://` 显示。这补 PR #267 留下的真机验证。
- `![[img]]` 按 D-02 方案 A 显示。
- 外部修改后就地「已重新载入」并保持滚动。删除或移动后顶部横幅仍留着最后内容。
- 外链 S-E 确认后交给系统浏览器。其他协议不打开。
- 文案与上面各节的逐字句子一致。键盘能完成打开、返回、确认和取消。Esc 关闭 S-E 并把焦点还回去，不因此回到文献库。

依赖：T3-3、T3-4，以及已经决定并合入的 T3-5。验收：Anvil 真机报告，放在该次 PR 的 `docs/evidence/<PR号>/`。本计划不写那份报告。

对应：AC-34、AC-35、AC-36、AC-42 的端到端。仍不把待定标的毫秒和字节数写成通过条件。

## 不做

- 本单不写业务代码、测试代码、契约改动。不开始 T3-0。
- 不改任务 1 已合入的 `packages/ui-kit/src/markdown/markdown-view.tsx`。`md-image.tsx` 与 `md-link.tsx` 等 T3-5 的决定。
- M3：笔记库、打开文件夹、文件树、图谱、库内 `[[链接]]` 跳转、编辑态。不渲染「打开所在文件夹为笔记库」。不点亮「Markdown 笔记库」。
- 单文件里的相对链接和 `[[链接]]` 只显示，不跳转。
- 不实现写入、删除、改名用户的 `.md`（N-18）。最近项移除只删列表记录。
- 不在 renderer 使用 `file://`，不从 `destination` 拼路径（N-25）。
- 不改 `DESIGN.md`、`docs/design/**`、`docs/design-principles.md`（N-10）。
- 不改任务 2 计划、`docs/approvals.md`、`docs/prd/**`、`docs/arch/**`、`docs/spec-changelog.md`。
- 不碰 PR #238、Issue #28。不发版，不合入，不把本 PR 标成 Ready。
- 不把 5 MB、300 ms、1 秒、720 px、200 ms 写成验收数字。

## 约束

- 单窗口、三个场景。`.md` 打开后仍在「阅读」。优先系统文件对话框、系统菜单、拖入和已有的返回入口，不自造第二套打开控件。
- 契约先行。一个实现 PR 一个切片。同时活跃的 feature 分支不超过 3 个。
- UI 不解析 Markdown，不判断链接协议，不决定是否重载，不读 front-matter（P7，RULES §8）。
- seam 不返回绝对路径。日志不记密钥、正文、绝对路径（[docs/arch/11.md](../arch/11.md)）。
- 只读。`getCapabilities` 保持 `{ canWrite: false }`。
- 重载提示用 DESIGN §4.5.2 的就地一行，不用 md-reader 的右下角轻提示。
- 本任务受 UI 与业务核心解耦约束：ARCHITECTURE.md §2.1 与 RULES.md §8。改 UI 不得改变核心行为，也不得让核心测试失败；seam 不够用时先停下来说明缺什么。

## 决策记录（Decision Log）

只记会影响后续的决定。Wisdom 的决定写原话，并链到 [docs/approvals.md](../approvals.md) 对应行。Forge 的排序标「Forge 排序，非业主决定」。2026-12-18 的两则评论还没有台账行，链接指向评论。

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 「按推荐：三项都选 A。阅读用 S-C 独立壳；最近在文献库分组；单个 .md 不进全部论文、本批不点亮笔记库。先补 DESIGN，不开工实现，不合入 #238，不发版。」 | 放置。见台账 2026-12-06 17:11 | 2026-12-06 17:11 | Wisdom |
| 「按推荐：批准 Loom 任务 2 原则检查结论；继续定稿 PRD/ARCHITECTURE/RULES（及执行计划）。不开实现，不开任务 3，不发版，不合入 #238，不关 #28。」 | 任务 2 的数据 / 呈现分界。见台账 2026-12-09 03:02 | 2026-12-09 03:02 | Wisdom |
| 「按推荐确认拆分，D-05 不加 reason，MdImage 显示归任务 3」 | 见台账 2026-12-11 20:52。这句话管的是当时那份契约：不加 `MdImageRef.reason`。它没有把任务 3 还要不要这个字段定下来 | 2026-12-11 20:52 | Wisdom |
| 「全部按照你的推荐执行就可以了。」以及「这个也是全部按照你推荐执行。」 | [评论 7835658013](https://github.com/wisdom-km/open-immerse-v2/issues/255#issuecomment-7835658013)。评论把推荐记成：批准 Loom 任务 3 原则检查；D-02 选方案 A；D-06 本批只认 `.md`；细节以 DESIGN 为准。用户原话是这两句，加上同评论里批准合入 PR #267 的那一句 | 2026-12-18 16:59–17:00 | Wisdom |
| D-02 = 方案 A。core 后处理把指向本地图片的 embed wikilink 转成带 `assetId` 的 `image` 节点。解析器与已合入的 ui-kit 不动。笔记 / PDF 嵌入仍归 M3 | 评论 7835658013 的落定决议第 3 条。alt 的具体句子是本计划的 Forge 排序，见 T3-1 | 2026-12-18 16:59–17:00 | Wisdom |
| D-06 = 本批只认 `.md`。不放行 `.markdown`。`.MD` 维持现状，判为非 Markdown | 评论 7835658013 的落定决议第 4 条。与 DESIGN 文案、AC-34、现行 `md-file-kind.ts` 一致 | 2026-12-18 16:59–17:00 | Wisdom |
| 重载提示用就地一行「已重新载入」，`role=status`，不浮出。空态「把 PDF 或 .md 拖到这里」。拖入中「松开即可打开」。非支持格式「只支持 PDF 和 .md」。返回沿用 PDF 阅读器现状与 UIX-16。Esc 只关闭 S-E 与覆盖层。md-reader 的「标签页」只记录，按单窗口实现 | 交接稿写明这些句子，并写「文案与交互以 DESIGN 为准」。评论 7836036821 批准了该交接稿。评论 7835658013 只写到「细节以 DESIGN.md 为准」，没有逐句列出 | 2026-12-18 17:17 | Wisdom |
| 「批准任务 3 执行计划交接稿（/workspace/oi-t3/T3-plan-handoff-v1.draft.md，sha256 4180a71c），以 Grok 4.7 High（Fast 关）启动 Cloud Agent 在 feature/m2-255-md-reader-ui-plan 产出计划并仅开 Draft PR」 | 本文件的授权。只产计划，只开 Draft。见 [评论 7836036821](https://github.com/wisdom-km/open-immerse-v2/issues/255#issuecomment-7836036821)。sha256 全文在评论里是 `4180a71ce6b39fbd7607c8a0bca50d0686b91727f9c778269a0c9f16a5d75b69` | 2026-12-18 17:17 | Wisdom |
| PR #267 的真实 Electron `protocol.handle` 与 `MdImage` 端到端，留到任务 3 接入 `MdImage` 之后 | 评论 7835658013 所引的合入批准里写了「本步不做 Windows 真机、留任务 3」。落在 T3-6 | 2026-12-18 16:59 | Wisdom |
| G1–G8 排成 T3-0、T3-1、T3-2，而不是写回任务 2 计划 | 数据面缺口要先于 S-C。交接稿要求本单不改任务 2 计划 | 2026-12-18 | Forge 排序，非业主决定 |
| 新字段放在 IPC 成功体上，不给 `MdDocumentWindow` 加必填字段 | T3-0 先合入时，已有的 `toWindow` 必须仍能通过类型检查 | 2026-12-18 | Forge 排序，非业主决定 |
| 链接类别用 `external` / `inactive`，同文件 `#标题` 只用 `anchor` 占位 | UI 不判断协议。M3 的笔记与 PDF 跳转不进这个类型。滚动与否仍未决 | 2026-12-18 | Forge 排序，非业主决定 |
| `shell.tsx` 只由 T3-4 修改。T3-3 用可选 props | 两个实现 PR 不要同时改壳。G11 的热点改动留在一个 PR | 2026-12-18 | Forge 排序，非业主决定 |
| D-02 的 alt：有别名用别名，没有则用 target；带 `#` 的 embed 不转图片 | 评论只定了方案 A，没有另给 alt 原文。target 与 alias 的拆分已在解析器里 | 2026-12-18 | Forge 排序，非业主决定 |

### 未决（不要写成已定）

| # | 项 | 现状 |
| --- | --- | --- |
| D-05 | `MdImageRef.reason` 是否进契约 | 2026-12-11 的契约没有加。2026-12-18 的交接稿写明仍未决。T3-0 不加。占位文案在决定前用通用占位，不依赖 reason |
| 锚点 | 同文件 `#标题` 是否在单文件内滚动 | 未决。大纲控件的点击滚动是另一件事，写在 T3-4。正文里的 `#标题` 只标 `anchor`，不滚动 |
| T3-5 | 能否改 `md-image.tsx` / `md-link.tsx` | 四个选项与代价见上。不在本文件选择 |
| 快捷键 | UIX-16 写 Alt+←、⌘[、设置内 Esc 回到上一场景 | 现行 PDF：这两个键是位置后退；Esc 在设置里关闭设置，不是阅读器的返回。S-C 沿用现状。要不要改键，需 Forge 排序，本批不改 DESIGN |
| 数字 | 截断阈值、去抖、重载时延、720 px、骨架的 200 ms | 待定标或待审批。断言不锁这些数 |
| S-E 附加 | md-reader §4.5 还有「复制链接」和「本次会话不再询问此域名」 | 交接稿的 T3-4 清单没有这两项。不纳入本批必做。若要做「不再询问」，要有会话记忆，并由 core 记住已允许的域名，UI 不自己判断 |
| 错态句子 | `not_found` 等四码的中文 | md-reader 只给了错误码。不自造。问 Loom |
| `not_pdf` | 内容不是 PDF 时的句子是否改成「只支持 PDF 和 .md」 | 未决。扩展名不对用 DESIGN 那句。`not_pdf` 保持现状，直到另有决定 |
| 台账 | 2026-12-18 两则评论 | 还没有 `docs/approvals.md` 的行。本单不补 |

## 未核实

1. 没有跑 Electron，没有发真实的 `protocol.handle` 请求，没有打开桌面窗口看 Esc 和拖入。上面关于键盘和文案的句子来自源码与 DESIGN，不是一次运行。
2. Electron 45.2.1 上 `webUtils.getPathForFile` 的运行时可用性。任务 2 计划已标未核实。本计划没有补跑。
3. Loom 原则检查文件不在本仓库。评论 7835658013 写的路径是 `/workspace/oi-qa/v2-md-basics-task3-principle-2026-12-18/LOOM-PRINCIPLE-CHECK.md`，sha256 `bcb8dbb909c906f3beafcad6c5c430eba9eb84b505cbf078bb64424feaaba592`。本计划没有重算这个哈希，也没有读到那份文件的正文。
4. 评论 7835658013 与 7836036821 的正文已读。没有对照桌面端审批卡的画面。评论里写了卡片编号 `t4026s21660`、`t4024s21647`、`t4031s21693`。本计划照录，不另编 widget 编号。
5. `not_pdf` 的产生点不止分流。文献库导入在「扩展名像 PDF 但内容不是」时仍会返回它。没有跑一次导入。
6. 菜单「打开…」与主按钮「打开文件…」的措辞差，任务 2 计划已记录。本计划不改菜单标签。

## 后续需要同步的规格句子

本单发现这些句子与基线或与 2026-12-18 的决定不一致。只列在这里，不在本单修改。

- [docs/arch/04-05.md](../arch/04-05.md) §4.5.9：仍写 `.markdown` 未决、`![[img]]` 的处理路径未选定、单文件图片类型分支尚未实现、监视库未决、任务 2 不新增 `ResolvedLink`。D-02 与 D-06 已由评论 7835658013 落定。D-07 已定 Node `fs.watch`。D-08 与 PR #267 已把图片类型分支做进 `markdown-asset-protocol.ts`。`ResolvedLink` 按本计划在 T3-0，而不是任务 2。
- [docs/arch/09.md](../arch/09.md) 关于 M2 单文件图片「代码尚未实现」，以及该段所写的 `reading-asset-protocol.ts` 只放行 PDF。基线上已有 `apps/desktop/src/main/markdown-asset-protocol.ts`。
- [docs/prd/08-01.md](../prd/08-01.md)「M2 单文件的任务拆分」没有写 G1–G8 要作为任务 3 的前置契约。后续可加一句指针指向本文件。
- [docs/prd/06-01-01.md](../prd/06-01-01.md) 文首写界面表现以 md-reader §4 为准。重载句、空态、拖入和非支持格式按 2026-12-18 的交接稿以 DESIGN 为准。两处并列，后续文档单要写明以哪一句为准。
- [feature-m2-255-md-open-core-plan.md](feature-m2-255-md-open-core-plan.md) 的 D-02、D-06 仍写未决，步骤 9 仍是「未做。未授权」。本单不回填。
- `image-ref-extract.ts` 与 `md-file-kind.ts` 的注释仍写 D-02、D-06 未决。实现单再改注释。
- [docs/approvals.md](../approvals.md) 没有 2026-12-18 两则评论的行。

## 证据链接

- `docs/evidence/269/commands.md`：本单实际跑过的命令和退出码。Draft PR 是 [#269](https://github.com/wisdom-km/open-immerse-v2/pull/269)。

## 自检

- [ ] 影响 arch / prd 吗？影响的句子列在「后续需要同步的规格句子」。本单按交接指令不改那些文件，也不改 DESIGN。
