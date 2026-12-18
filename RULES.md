# open-immerse v2 协作与编码规则（RULES）

状态：v0.6，规格基线（唯一真相源之一）。变更记录见 [docs/spec-changelog.md](./docs/spec-changelog.md)。
适用对象：所有人类开发者与 AI Agent。
同级规格：[PRD.md](./PRD.md)（做什么）、[ARCHITECTURE.md](./ARCHITECTURE.md)（怎么搭）。视觉与交互：[DESIGN.md](./DESIGN.md)、[docs/design-principles.md](./docs/design-principles.md)，Loom 2026-10-30 已入库。结构、状态与「当 seam 返回 X 时显示 Y」按 DESIGN 实现；标「待审批」的颜色、间距、字号不当作定稿。其他人或 Agent **不得**改正文（N-10）。

规则冲突时的优先级：用户（Wisdom）的明确指示 > 本文 > ARCHITECTURE.md > PRD.md 中的实现建议 > `docs/architecture/` 草案。

---

## 1. 编码约定

### 1.1 TypeScript

- `tsconfig` 基线：`strict: true`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`、`noImplicitOverride`、`noFallthroughCasesInSwitch`、`useUnknownInCatchVariables`、`verbatimModuleSyntax`。
- 模块：ESM；`import type` 导入类型；禁止默认导出（React 路由懒加载除外）。
- 禁止 `any`；必须绕过类型时用 `unknown` + 类型守卫。`@ts-expect-error` 必须附原因，`@ts-ignore` 禁止。
- 错误：seam（切片的 `index.ts`、`pure.ts` 与 IPC 命令）一律返回 `Result`，错误是带 `code` 的普通数据，不向 seam 外抛异常（ARCHITECTURE §2.4）；切片内部可以抛 `AppError` 子类（带错误码），由用例在 seam 处转换；不抛字符串；adapters 把外部错误映射为契约错误码。
- 异步：端口与 adapters 中所有可能耗时的调用接受 `AbortSignal`；`AbortSignal` 不穿过 seam，取消经 `jobs.cancel({ jobId })`；不写无上限的重试或轮询。
- 不写模块级可变状态（ARCHITECTURE F-06）。
- 命名：文件 `kebab-case.ts`；React 组件文件 `kebab-case.tsx`，组件名 `PascalCase`；端口接口名词（`TranslationProvider`），用例动宾（`translatePage`）。
- 注释只写代码表达不了的约束或原因，不复述代码，不写「本次修改了什么」。

### 1.2 Python（worker）

- Python 版本以 `workers/parser/pyproject.toml` 为准；依赖用 `uv` 管理，`uv.lock` 入库。
- ruff（lint + format）、pyright strict（Wisdom 2026-10-31 14:12 锁定。不再用 mypy）。
- 类型注解覆盖全部公开函数；协议模型只来自生成的 `oi_worker/protocol/`，不得手改。
- 重依赖（Paddle、Torch、vLLM 等）只能出现在对应引擎目录与 `runtime/`，不得出现在 `api/`、`jobs/`、`preprocess/`。
- 模型与权重只从 `runtime/` 模型清单登记的来源加载，并校验 sha256；需要 `trust_remote_code` 的模型必须锁定 `revision` 到具体提交，并在 PR 描述说明。

### 1.3 Lint 与格式

- Prettier + ESLint（typescript-eslint `strict-type-checked`）；ruff。
- 关键规则（错误级）：`complexity: 15`、`no-restricted-imports`（按层）、`no-restricted-syntax`（顶层 `let`）、`no-restricted-globals`（全局禁用 `chrome`；core 路径另禁 `window`、`document`、`navigator`、`location`、`history`、`localStorage`、`sessionStorage`、`requestAnimationFrame`，ARCHITECTURE G14）。`max-lines-per-function` 为 off，不改为 warn，因为 lint 是 `eslint . --max-warnings 0`。仓库没有 `max-params` 配置；参数 4 个只是 ARCHITECTURE §6 的评审口径，本轮不新增自动检查。ruff PLR0915 与 `max-statements = 80` 保留，计的是语句数量，不是物理行数。
- Markdown 与公式渲染（ARCHITECTURE §4.5）：renderer 全局 `react/no-danger` 为错误级；`katex` 只能在 `packages/ui-kit/src/markdown/math.tsx` 与 `packages/features/formula/src/adapters/katex-renderer.ts` 导入，选项只从 `contracts/src/latex-policy.ts` 读取，不得在别处另写一份；Markdown 解析库只能在 `features/markdown/src/domain/parse/` 导入；`features/markdown/src/adapters/**` 禁止导入 `fs` 的写入类 API。
- 依赖方向由 CI 门禁检查（ARCHITECTURE §13）。文件行数的设计原则见 §1.6。行数脚本改为打印，不因数字失败。不得在本地关掉依赖、密钥、许可证、格式、类型、测试或圈复杂度。

### 1.6 职责、解耦与行数

Wisdom 2026-11-22 14:20、14:22。原话只登记在批准台账，这里不改写成另一句授权。

- 一个功能落在对应的模块和文件里。一个文件只做一种职责。
- 不同功能不堆进同一个文件。
- 依赖方向仍是界面 → seam → core（§8、ARCHITECTURE §2.1、§5）。
- 总 diff、单文件行数、职责是否耦合，分开审查。
- 600 不是本项目的机械设计约束，也不是开工前必须先有完整 numstat 的条件。
- 合理规模和可审查性写在 PR 里：这些文件为什么这样分，超出原先轮廓的原因是什么。
- 用户举过重构时的几千行或一万行。那是举例，不是新的许可额度。
- 不为每个小函数机械建一个文件。
- 不把文件拆开后仍共享一大块可变状态，并把它叫作解耦。
- 不压缩格式、不删测试、不用没有语义的拆分去迎合行数。
- 14:22 当时不改行数脚本。Forge 2026-11-22 审查 `22359df` 之后，这些脚本改为打印：普通 600、入口 150、组件 400、测试 800、总 diff 600、contracts-only 200，以及热点文件 diff 30，都不再因此失败。不读取理由字符串。PLR0915 不关。分支保护不改。改脚本之前的 CI 失败不改记成通过。

### 1.7 代码规模与审查

Wisdom 2026-11-22 15:01、15:02、15:03。原话在批准台账。15:04 批准文档核对通过后合入并继续推进；本代理不因此把 Draft 标成 Ready，也不合入。文档合入批准不是未审实现代码的合入许可。

- 继续统计 PR 的新增、删除和各文件行数。行数用来看规模和审查注意力，不单独否决。取消「超过 600 行即失败或停工」，也不把逐次在提交说明里写理由字符串当作继续工作的前提。这不是无限额度，也不是把举例的一万行写成新额度。
- 审查看批准范围、正确性、安全、职责归属、解耦、依赖方向、复杂度、测试是否真能检出错误，以及证据是否完整。规模如果导致无法审完、混入独立功能、职责不清或测试不足，可以要求收敛或按职责拆开，并写明原因。
- 优先交小且内聚、能独立审查的变更。相关产品和测试放在同一批。独立功能和无关的大重构分 PR。不拆成单独看不懂、验不了或让系统不能用的中间提交。
- 较大或跨模块的变更要写明：为什么属于同一项已批准任务、功能到模块到文件的映射、关键接口和依赖方向、为什么不能再拆成独立交付、建议的审查顺序，以及测试、回归和平台证据。没跑、没覆盖或只有作者声称的结果，不写成已验收。
- 不为了把计数做小而删测试、跳过测试、压缩格式、藏起新文件或弱化证据。
- 自动检查已按 Forge 修正版对齐：纯行数打印，不因此失败。ESLint 函数行数规则为 off。PLR0915 仍是语句数量检查。G11 只报告两个文件名的 diff 行数，不验证解耦。依赖方向、密钥、许可证、格式、类型、测试和圈复杂度仍会失败。run 44996860301 停在总行数，后面没跑到的步骤不能记成通过。
- 公开参考是 Google Engineering Practices 的 Small CLs 与 What to look for in a code review，链接在 ARCHITECTURE §6。原文鼓励小而完整的变更，没有统一的太大门槛，审查者仍可以要求拆分。取消 600 硬阻断是本项目的决定，不是所有大公司的惯例，也不是把那两页的行数例子拿来当新门槛。

### 1.4 测试命名与组织

- TS 测试放在切片的 `test/` 下：`test/core/`（经 seam 的核心测试，Node 环境，不渲染 UI）、`test/adapters/`、`test/ui/`；文件名 `<被测文件名>.test.ts`；Python 为 `tests/.../test_<被测模块>.py`。
- 用例名描述**行为与条件**，格式：`<结果> when <条件>`，例如 `rejects translation when a formula placeholder is missing`。中文团队可写中文，但同一文件保持一种语言。
- 与验收标准对应的用例在名称前加编号：`AC-03 rejects translation when ...`。
- 从 v1 移植的规则测试，在 `describe` 名称后注明来源：`describe('integrity-check (v1: lib/pdf-blocks.js)')`。
- 测试只断言可观察行为；禁止读取源码文本断言（ARCHITECTURE F-08）；禁止真实网络（HTTP 客户端在测试中默认拒绝未打桩的请求）。

### 1.5 依赖引入

- 新增运行时依赖须在 PR 描述写：用途、许可证、体积、替代方案。
- 本项目许可证为 **Apache-2.0**（Q6，见根目录 `LICENSE`）。新依赖必须与 Apache-2.0 兼容。
- 许可证白名单：MIT、Apache-2.0、BSD-2/3、ISC、MPL-2.0（仅作为独立文件使用时）。
- PSF-2.0 不进上面的白名单。只允许 `tools/check-license/dev-only.json` 里点名的包，不论它在 dev / CI 组，还是在运行时依赖闭包里。当前是 `typing_extensions`（import-linter 的传递依赖，Wisdom 2026-10-31 14:12；也经 pydantic、pydantic-core、anyio 进入 oi-worker 的运行时闭包，Wisdom 2026-11-03 23:33）。名单外的包用到 PSF-2.0 仍然拒绝。
- **禁止 GPL / AGPL**（任何版本），不接受例外申请。已知禁止项：PyMuPDF（AGPL-3.0；包括作为 MiniCPM SDK `pdf` extra 被间接引入），以及 MinerU 在 2026-04-14 之前以 AGPL-3.0 发布的版本。
- LGPL、非商用、自定义许可证一律需要用户批准；已知需批准的：MinerU 当前版本（MinerU Open Source License，Apache-2.0 加附加条款）。
- 间接依赖同样适用：引入一个包前检查它的 extras 与传递依赖，不得借上游包把需批准的许可证带进来。
- 模型权重视同依赖：在 worker `runtime/` 模型清单登记名称、版本、sha256、许可证与官方出处；非商用或自定义许可证的权重需要用户批准。
- 「借鉴思路」不等于引入代码：可以参考需批准许可证项目的公开算法描述，但不得复制其代码或把它加为依赖。
- **BabelDOC**（`funstory-ai/BabelDOC`，AGPL-3.0，依赖 PyMuPDF；Wisdom 2026-10-30 21:12）：只借思路（ARCHITECTURE §7.11 列出的六项），严禁复制、改写、翻译成 TS 或摘录它的代码，也不引入它与它的依赖。参考时只看 README 与公开文档；PR 描述写明参考了哪一项、查阅的提交。实现由我们按规格自写，不得对照它的源码逐段改写（N-19）。
- 不复制第三方代码进仓库；确需复制时保留许可证头并在 `THIRD_PARTY_NOTICES.md` 登记。

## 2. 分支、提交与 PR

- 分支命名：`feature/<简短描述>`（功能与文档）、`fix/<简短描述>`（修复）、`chore/<简短描述>`（工具与依赖）。小写、连字符。
- 一个分支只做一件事；一个 PR 只动**一个切片**（ARCHITECTURE §3.1，G18）。同一切片的 UI 与 core 可以在一个 PR 里；UI 改动的 PR 不得改另一个切片的 core。契约（`packages/contracts`）改动单独成 PR，先合入，再开实现 PR；契约 PR 的非生成代码超过 200 行时，在 PR 描述写明不拆的理由（G12）。
- 提交信息：Conventional Commits，类型 `feat|fix|docs|refactor|test|chore|build|ci`，范围用切片名，例如 `feat(translation): reject reordered placeholders`。描述可用中文。
- PR 一律先开 **Draft**。自检（§4、§5 与 §9）全部完成，并且 Forge 审查通过之后，才可以离开 Draft（[docs/WORKFLOW.md](./docs/WORKFLOW.md)）。作者不自行把 Draft 标成 Ready。
- PR 描述必须包含：
  1. 改了什么、为什么（关联 PRD 的 US / AC 编号）。
  2. 涉及的切片与热点文件（ARCHITECTURE G11）。
  3. 测试证据：命令、结果摘要；失败项与重跑记录（§4）。
  4. 未验证项与风险。
  5. 改动了 UI 或 core 路径时，附「UI–core 交接说明」（§8.4）。任务类型为「UI 改动」时，core 目录零改动（N-16、N-21）。
  6. 证据目录：`docs/evidence/<PR号>/` 的链接。放测试日志和截图。没有就写「无」。大文件写 CI artifact 链接，不把大二进制提交进仓库（N-12）。
  7. agent 工作记录：一小段，写读了哪些规格、关键决定、跑了哪些命令与结果、坑。不另建完整 agent 对话记录，Cursor 已保存 transcript。不新建 `docs/agent-logs/`。
  8. 自审：只列这次 diff 碰到的规则，不列没碰到的。每行一条：`ID | 结论 | 文件:行`。结论只写「遵守」或「违反」。`文件:行` 是 diff 里对得上的位置。
  9. 现状理解：小任务写三行（现在已有的行为、相关的节、还没做的部分）。改动超过 300 行，或跨模块（多于一个切片，或同时改 TS 与 worker）时，不在描述里展开，改为执行计划的链接。
- 上面第 1–9 条是描述里要有的栏目。怎样算这个 PR 做完，见 §9。栏目与 §9 对得上，不在描述里再写一套完成条件。
- 超过 300 行，或跨模块的任务，先复制 [docs/exec-plans/TEMPLATE.md](./docs/exec-plans/TEMPLATE.md) 为 `docs/exec-plans/<分支名>.md`。第一笔提交只有这份计划。Forge 审查通过之前不写实现。小任务不用这份计划。Cloud 交接附上该计划文件；计划引用的批准须在 [docs/approvals.md](./docs/approvals.md) 有行。
- 合入由 Wisdom 决定（N-03）。任何人与 Agent 不自行合入。仓库操作只在「合入」之后合入锁定的 SHA（[docs/WORKFLOW.md](./docs/WORKFLOW.md)）。
- **解析规则集的例外**（ARCHITECTURE §7.10）：改阅读顺序、扫描页判定或段落切分的规则时，TS `parsing/domain/text-layer/`、worker 对应的纯规则模块与 `fixtures/parsing-rules/` 必须在同一个 PR 里改；这是唯一允许一个 PR 同时动 TS 切片与 worker 的情形，PR 里不得夹带其他改动。

## 3. 并行开发规则

目的：多个 Agent 同时工作而不在同一文件上冲突。

1. **开工前声明。** 在 PR 描述（或任务说明）写明：要改的切片、要改的热点文件。热点文件包括：`apps/desktop/src/main/composition-root.ts`、`apps/desktop/src/renderer/slots.ts`、被两个以上切片 import 的契约文件（如 `ids.ts`、`errors.ts`；清单由 `tools/check-hotspots` 按 import 图算出）、`dependency-cruiser` 配置、`tools/check-file-size/allowlist.json`、根 `package.json`、`pnpm-lock.yaml`。只被一个切片使用的契约文件（如 `contracts/src/ipc/<切片>.ts`）算该切片的文件，不是热点（架构评审 P1-11）。
2. **一个切片同一时间一个活跃 PR。** 与进行中的 PR 改同一切片时，串行；或先抽出接口（契约 PR）再并行。
3. **契约先行。** 新功能先合入契约（类型、IPC 定义、端口接口），实现可以先返回固定值；接口稳定后，各切片并行实现。
4. **热点文件只加行。** 装配根与插槽注册遵循「一行一个切片」，PR 对每个热点文件的改动不超过 30 行（G11）。只有切片间的 UI 事件需要登记（ARCHITECTURE §4.3、§5.3）：写明名称、载荷类型、发布方切片与订阅方切片，并附 ADR。登记文件在首个切片间事件出现时建立，路径是 `contracts/src/ui-events.ts`，现在还没有这个文件。G5 的 `ui-events-declared` 仍延后（Issue #34）。
5. **迁移不撞号。** 数据库迁移放在各切片自己的 `migrations/`，编号只在切片内递增。
6. **锁文件冲突**：以目标分支为准重新生成，不手工合并。
7. **短分支。** 分支落后目标分支时先同步再继续；同步方式用 merge 或 rebase 均可，但已推送的共享分支不得 force push（§6）。
8. **活跃分支数量（Wisdom 2026-12-19 02:05）。** 不设同时活跃 `feature/*` 分支、PR 与 worktree 的数量上限。能否并行只看：文件不重叠、契约不互相卡住、没有共享可变状态争用（本节第 1、2 条与 §4.1 第 3 条）。QA 与真机验证仍串行，一次一个。

## 4. 测试运行纪律

- **全量每个 tip 只跑一次。** 对同一个提交（分支 tip），完整测试套件（TS + Python + 静态门禁）只完整运行一次。不得在没有新提交的情况下反复跑全量「碰运气」。
- **失败只重跑失败项。** 全量出现失败后：修复 → 提交 → 只重跑失败的用例（`pnpm test:failed`、`uv run pytest --lf`）确认修复；新的 tip 若需要全量（例如合入前），再跑一次全量。
- **记录。** PR 描述写明：全量运行所在的提交 SHA、通过 / 失败 / 跳过数量；每次只重跑失败项的命令与结果。
- **不稳定测试（flaky）。** 连续两次在相同代码上结果不同，即判定为不稳定：开 issue、加 `quarantine` 标记移出门禁，并在 issue 中写修复所有者；不得通过删测试或放宽断言让 CI 变绿。
- **慢测试。** 需要真实模型、真机或付费 API 的测试标记 `@model` / `@device` / `@paid`，不进 PR 门禁，只在手动或夜间任务运行，且付费测试必须有调用次数上限。调用真实托管 API 的冒烟测试标记 `@live`，按 `@paid` 对待（平台标「免费」的服务也一样），只在对应 Key 已作为环境变量提供时运行（云端 Agent 经 Cursor Secrets 注入，开发者本机见 ARCHITECTURE §15.4），Key 不存在时跳过（ARCHITECTURE §12、§15.4）。
- **两种来源同一套契约测试。** 有「本地 / API」两种来源的模型能力，两个来源跑同一份契约测试（假后端或去掉凭据与图片内容的录制样例）；只测其中一个来源不算完成（ARCHITECTURE §7.0）。M0/M1 的本地来源跑 stub，不把真机推理当作门禁（Wisdom 2026-11-02）。
- **服务商适配层的契约测试。** 每个格式适配器跑 `packages/providers/src/testing/` 里它支持的能力对应的共享套件，每条注册表记录至少跑 auth 与 errors；样例只用合成数据（假 Key 用登记在 gitleaks allowlist 的测试前缀，图片用合成图，不用真实论文页面），样例目录的 README 记来源文档链接与查阅日期（ARCHITECTURE §7.9.7）。
- **跳过。** 门禁中出现 `skip` 视为失败，除非 PR 描述写明原因且关联 issue。
- **调试模式。** 产品日志的调试模式默认关。打开后的明细仍不得含密钥、论文正文、译文、提示词、绝对路径（§5 第 8 条；密钥与令牌的存放见 N-05）。调试日志写在 `<应用数据目录>/debug/`，只存本机；用户不主动选择就不上传（ARCHITECTURE §11）。开启后最多保留 7 天，且总量上限 50 MB：天数或体积先到哪一个，就按时间从旧到新删除。用户可随时「清空」。关闭调试模式时询问是否删除调试日志；用户不删除则已有文件留到触及 7 天或 50 MB。7 天和 50 MB 写死。产品诊断日志的保留天数与体积仍等 M2 实测，不套用这里的上限。
- **证据目录。** Cloud Agent 与 Anvil 的测试日志、截图放在 `docs/evidence/<PR号>/`。大文件用 CI artifact 链接代替入库。产品运行日志在本机应用数据目录，工作记录在 PR 描述里，三处各写各的（ARCHITECTURE §11）。

### 4.1 执行前核对

本节是执行核对，Wisdom 2026-11-23 19:27。上面各条仍在，一句不改。本节不改 §9 的完成条件，不改 PRD 的验收编号，不改 ARCHITECTURE §13 的门禁，不改 DESIGN 的 DS 与 UIX。它不减少既定测试，不把 `skip` 改成通过，也不让后一次通过冲销先前的失败、补跑、`skip` 或偏差。仓外的执行前检查正在准备。本文件没有落地那个检查，也没有一次实证证明它拦得住命令。不得把它写成无法绕过的系统强制。执行者仍不得绕过下面五条。

1. **版本、路径、资源、临时目录和历史先核。** 启动前核对并留下记录：实际 `node` 是否就是仓库 `.nvmrc` 的 `22.23.4`。`package.json` 的 `engines.node` 是 `>=22.23.4`，达到最低版本不等于钉版等价。uv 对照 `workers/parser/.uv-version` 的 `0.13.6`，Python 对照该目录锁定的 3.11 补丁。同时核对要用的可执行路径、磁盘与 inode、临时目录，以及 git 历史是浅克隆还是全历史。任一不符即停。不把另一版本或另一路径上的结果写成钉版结果，也不从偏版结果推断钉版环境必然失败。
2. **命令 argv 与失败项在启动前冻结。** 写下完整 argv、文件或 selector 清单、期望的文件数与用例数，以及这一次是首跑还是第几次补跑。先展开 `package.json`：`test` 是 `vitest run`，没有 `test:failed`。`pnpm test -- <文件>`，或在 argv 里再夹一个 `--`，不能当作「只补失败项」，除非展开后的 argv 和报告里的文件范围都等于冻结清单。实际文件数、用例数或路径不符，这一次立即记 FAIL 并停止。不把全库通过追认成定向补跑。
3. **共享可变状态隔离或串行。** 会写同一 git 目录、同一工作树、同一临时目录或同一检出的测试与扫描，要么先有隔离证明，要么串行。没有隔离证明不得并行。只看见浅克隆标记或计数变化、没有写入者追踪时，不得把某个并发进程写成已证明的写入者。
4. **必要失败是 FAIL，证据缺失是 HOLD。** 不写「PASS 但有风险」来代替 FAIL 或 HOLD。后一次通过、补跑、`skip` 或偏差说明都不覆盖先前的失败记录。标题写 PASS 不能当退出凭证。
5. **改公开接口之前核伴生清单。** 改暴露面、生成物或装配之前，列出单测、类型、生成物、装配和 e2e 里断言这份接口的全部文件，并对照本次白名单。伴生文件在白名单外就停，不先改。本条不扩大白名单，也不自动批准补验次数。

## 5. 代码评审清单

评审者（人或 Agent）逐项检查，任何一项不满足即要求修改：

1. 每个新增或修改的文件**只承接一种变化**（状态、取数、展示、持久化、装配中的一种）。
2. 文件、函数大小在建议上限内；超过建议上限有理由；没有触及硬上限。
3. 新增的 import 符合层方向与切片依赖矩阵（ARCHITECTURE §4.3、§5）。
4. 没有新的模块级可变状态；没有新的 `utils` 类文件。
5. 入口与装配文件只有装配代码。
6. 端口新增或变更时，`testing/` 中的契约测试同步更新，且至少两个实现（内存 / 真实）都跑过。
7. 涉及公式、来源、版本、费用的改动有对应的 domain 测试，且覆盖失败路径。
8. 日志与错误信息中没有正文、译文、提示词、密钥、绝对路径。调试模式打开后同样禁止。密钥、令牌与 `.env` 的存放见 N-05。只存本机、不默认上传、调试日志的 7 天与 50 MB，见 §4「调试模式」与 ARCHITECTURE §11。
9. UI 改动遵循 DESIGN.md 与 docs/design-principles.md。标「待审批」的视觉数值不是定稿，不在实现 PR 里另写一套。
10. PR 描述完整（§2）。
11. UI 与核心解耦（§8）：业务规则（校验、计价、状态转移、权限、失败条件）只在 core；UI 改动 PR 中 core 文件零改动；seam 只传普通数据；新增或修改的规则有经 seam 的 core 测试且不渲染 UI。
12. 新依赖与模型权重的许可证与 Apache-2.0 兼容，没有 GPL / AGPL（§1.5）。
13. Markdown 显示（ARCHITECTURE §4.5.4）：UI 拿到的是 core 解析好的 `MdDocument`，不解析 Markdown 字符串、不拼路径、不判断链接是否存在、不决定是否重载、不读 front-matter；显示 Markdown 一律用 ui-kit 的 `MarkdownView`，不另写渲染器。译文块的样式只按 `translation.getBlocks` 返回的 `display` 选择，状态变化只从 `translation.onBlockChanged` 得知；不根据 `retranslateBlock` 的返回、计时器或任务事件推断块状态（ARCHITECTURE §8.1.1）。
14. 模型能力 API 优先（ARCHITECTURE §7.0）：新增或修改由模型提供的能力时，有托管 API 就默认 API。「本地」保留在设置主选项里（不放进「高级」），与 API 走同一端口或同一种 worker 作业。2026-11-02 起本地是第二路线：M0/M1 只留接口和 stub，不写 `docs/deploy/<能力>.md`、不下载模型、不设本地推理门禁，标为推迟，不删除。面壁 Jev 除外（同日 17:03，里程碑同日 17:21）：`jev.route` 只取 `'api'` 或 `'local'`，默认 `'api'`，契约里两条都是一等。最小托管 API 客户端在 M1（`jev.route='api'`），M6a 接入完整流程；本地是同一契约上的 stub。选 `'local'` 时对面壁 Jev 的请求为 0，不偷偷回退到 API，外发同意不把 Jev 算成面壁的外发能力。切换这条路线，以及以后换掉 stub，不由单元测试验收。「改动只落在 `quality/backends/local_engine`」只约束 `local_engine` 路径。自建 Jev Docker 用 `jev.route='local'`，但走 `quality/backends/jev_http`；该路径的改动只落在 `jev_http` 的主机配置，该路径之外的代码改动为 0。验收是 CI 的 diff 路径检查，或 import-linter 契约（只有装配根按 `jev.route` 分支）（PRD AC-103 ⑤）。这个键不是 `ing_route`，也不是版面的 `RouteConfig.layout`。硬件画像只用于标注「本地」的可行性；没有 Key、拒绝外发或 API 不可用时按 §7.0 表降级，不静默改用其他付费服务或本地；新服务的 Key 变量名先登记在 ARCHITECTURE §15.4，代码不读 `.env`。
15. 付费调用先预留（ARCHITECTURE §7.8）：任何向外部服务发出、可能计费的请求（Jev、引擎 B、云 OCR、多模态、翻译、问答、TTS / ASR，以及以后新增的）在发出之前调用 `BudgetGate.reserve`，被拒就不发请求，按 §7.0 降级；完成后 `settle` 实际用量，未发出则 `release`。计价、额度、上限判断只写在 `budget/domain`，其他切片与 worker 不自己算钱；单价未知时用请求数 / 页数 / token 上限，不当作 0 元。测试覆盖「被拒时请求数为 0」。
16. 跨切片编排只在 `ingest`（ARCHITECTURE §4.2、§7.1、F-17）：按顺序调用多个切片的 seam 并按结果分支（解析 → 评分 → 采用 → 翻译、补救后重评）只写在 `ingest` 的用例里；UI、hooks、装配根、`jobs` 与其他业务切片里出现这种顺序即退回。
17. 服务商细节只在 `packages/providers`（ARCHITECTURE §7.9、F-18）：新增服务商 = 一条注册表记录，格式没有时再加一个格式适配器；切片里不出现服务商主机名、请求体格式、鉴权头、错误码表，也不为某一家服务商新建切片适配器。模型的能力标记来自注册表或用户勾选，不探测，未知按否。
18. 外发检查与凭据（ARCHITECTURE §7.0 第 6 条、§10.1）：任何连接发出前经 `EgressCheck`；回环地址之外都算外发，包括远程 worker。桌面的服务商 Key 只由 main 按次授权，发给对应服务商与本机回环 worker，绝不发给远程 worker；Key 只放请求头，不放 URL（百度 OCR 的 `access_token` 例外，日志里必须打码）。测试覆盖「询问或拒绝时连接数为 0」与「远程 worker 收到 Key 的次数为 0」。
19. 解析规则集两侧一致（ARCHITECTURE §7.10、§7.11）：改阅读顺序、扫描页判定或段落切分的规则时，TS 与 worker 两侧和 `fixtures/parsing-rules/` 的夹具在同一个 PR 里改，夹具只用合成数据；输出变化时规则集版本升一级（`oi-rules/N`），已采用版本不改写；只改一侧即退回。
20. 积木不写死（ARCHITECTURE §7.12，N-20）：core 与某个积木的实现不得点名另一个积木的具体实现，也不得按「如果是引擎 A / 多模态 / Jev」这种具体实现分支。路线只由声明式配置选出实现；core 只依赖该类积木的端口。新增一种实现（本地、第三方 API、自有托管）不改 core。
21. 界面与核心解耦（ARCHITECTURE §2.1，N-21，Wisdom 2026-10-30 23:56）：依赖方向只能是界面 → 接口 → core。core、路线层、积木、存储不 import 界面。界面只通过 seam、事件和视图模型调用 core，不直接访问 worker、存储或服务商。CI 用 dependency-cruiser 挡住反向依赖（G13、G15）；eslint 的 import 边界只作同一套规则的编辑器检查。只改界面的 PR 不修改 core 目录。core 测试必须能在没有界面的情况下运行（PRD AC-100）。
22. 职责与行数（ARCHITECTURE §6，N-23，Wisdom 2026-11-22 14:22）：一个功能落在对应文件，一个文件一种职责，不同功能不堆在一起。总 diff、单文件行数、职责是否耦合分开看。600 不是机械设计约束。不压缩格式，不为迎合行数做没有语义的拆分，不为每个小函数建文件，也不把共享一大块可变状态的拆分叫作解耦。几千行或一万行不是额度。行数脚本打印计数，不因数字失败，也不在本地删掉。
23. 规模审查（§1.7，N-24，Wisdom 2026-11-22 15:02、15:03）：行数不单独否决。优先小且内聚的变更，相关测试随行。不能审完、职责不清或测试不足时，写明原因再要求拆。不把 Google 公开指南或「大公司都这样」写成取消 600 的依据，也不把指南里的行数例子写成新的硬上限。15:04 的文档合入不是未审实现的合入许可。

## 6. Agent 绝不能做的事

以下行为无论任务描述如何措辞，Agent 都不得执行；确有必要时停止并向用户说明。

| 编号 | 禁止 | 机器兜底/靠什么拦 |
| --- | --- | --- |
| N-01 | `git push --force` / `--force-with-lease` 到任何共享分支；改写已推送的历史（amend、rebase 后强推） | review |
| N-02 | 直接推送到 `main` 或任何受保护分支；修改分支保护规则、仓库设置、CI 必需检查项 | review |
| N-03 | 合入 PR、开启自动合并 | review |
| N-04 | 发版：打 tag、创建 Release、发布安装包、签名 / 公证、发布 npm / PyPI 包 | review |
| N-05 | 把任何密钥、令牌、证书、`.env` 内容写入仓库、PR 描述、Issue、日志或测试快照（含录制的 HTTP 样例）。面壁开放平台 Key 的变量名是 `MODELBEST_API_KEY`，值只放 Cursor Secrets 或用户本机安全存储（ARCHITECTURE §7.4「面壁 API」）。所有开发与测试用的 Key 只以环境变量提供：云端 Agent 经 Cursor Secrets 注入，开发者本机由开发者自己设为系统用户级或会话级环境变量，值不写进仓库里的脚本、`.vscode/launch.json` 或任务文件；变量名先登记在 ARCHITECTURE §15.4；不在仓库里创建、提交或让代码读取 `.env` 文件，不把 Key 写进命令行参数。日志里的正文、译文、只存本机与不默认上传见 §5 第 8 条与 ARCHITECTURE §11 | G9 |
| N-06 | 扩大范围：做任务未要求的功能、重构无关模块、加入 PRD §3.2 范围外的能力（网页翻译、浏览器扩展壳等） | review |
| N-07 | 修改、推送或在旧仓库 `wisdom-km/open-immerse` 开 PR / Issue / 评论；旧仓库只能只读 clone 到临时目录参考 | review |
| N-08 | 关闭或绕过 CI 门禁：删除 / 跳过测试、调高行数或复杂度上限、往 allowlist 加豁免、`--no-verify`，除非有用户批准的 ADR | review |
| N-09 | 手改生成文件（契约生成物、preload API、Python 协议模型） | G7 |
| N-10 | 编写或修改 `DESIGN.md`、`docs/design-principles.md`，以及 `docs/design/**` 的正文（属于设计师 Loom）。例外：按用户指示把 Loom 交付的原文放入 `docs/design/`，并在文首加「入库说明」写明来源与规格校正；正文不改 | review |
| N-11 | Agent 不得修改 `.cursor/environment.json` 与 `.cursor/install.sh`。要改须 Wisdom 批准；建议写在 ARCHITECTURE §15 或 PR 描述里。PR #15（Wisdom 2026-10-31 08:21）是一次性例外，只覆盖那次对 `install.sh` 的 sha256 校验，不作为以后的先例 | review |
| N-12 | 在 CI 或自动测试中调用付费 API、下载模型权重、提交大体积二进制（PDF、权重、音频）进仓库 | review |
| N-13 | 引入 GPL / AGPL 依赖（含 PyMuPDF，含经上游 extras 间接引入）；引入未经批准的 LGPL / 非商用 / 自定义许可证依赖 | G10 |
| N-14 | 删除或改写用户数据迁移、已入库的规格历史，或把「待基准定标」的数值自行填成具体数字 | review |
| N-15 | 以「模型说对」为依据把候选标为已核验；在代码或文档中编造上游模型能力、API 或测试结果 | review |
| N-16 | 在 UI 任务中修改 core 文件；为迁就页面给 seam 加参数或改返回形状而不先停下说明（§8 规则 2、3） | review |
| N-17 | 让识别结果在应当经过 Jev 时绕过评分进入已核验，或把没有 Jev 有效高分的公式标成已核验。当前已核验只有一条路（Wisdom 2026-10-31 01:14，修订 00:46 里「路线不含 Jev 时通过即可标已核验」）：Jev 有效高分，并且程序核对通过。Jev 应当运行时（评分开关为开，且路线的判定列表含 Jev），引擎 A、引擎 B、云 OCR、arXiv 对齐、多模态识别与补救都要经过评分，并且通过 ARCHITECTURE §7.5 第 1、2 步的四项（位置、字符集、编号、可渲染），才标已核验（Q1，Wisdom 2026-10-30 23:55）。arXiv 源码比对（第 4 步 `source-checked-latex`）算不算已核验由 [backlog](./docs/backlog.md) §8 W-5 决定，选定前不算，不在这里翻转 `source-check-standing`。路线不含 Jev 时不调用 Jev，记 `not-run/disabled`，不论开关开或关；第 5 步程序核对通过的显示决定是 `format-checked-latex`（徽标暂定「格式已核对」），不算已核验。核对步骤不改。把「格式已核对」或当前的「源码核对」标成已核验，同样禁止 | review |
| N-18 | 在 v2 为 `.md` 实现写入、删除、重命名，或以「保存」「导出」等任何名义写入用户的笔记库文件夹；在 preload 暴露 `markdown.writeFile`、在装配根注入 `MdFileWriter`（Markdown 方案 D7，ARCHITECTURE §4.5.7） | review |
| N-19 | 复制、改写、逐段翻译或摘录 BabelDOC（AGPL-3.0）的代码，把它或它依赖的 PyMuPDF 加为依赖，或对照它的源码写实现；只允许按 ARCHITECTURE §7.11 借用思路（§1.5） | review |
| N-20 | 在 core 或某个积木的实现里写死另一个积木：点名它的具体实现，或按具体实现分支。处理路线只由声明式配置选出实现，core 只依赖该类积木的端口（ARCHITECTURE §7.12，Wisdom 2026-10-30 22:45） | review |
| N-21 | 让核心业务依赖界面，或让界面直接访问 worker、存储、服务商。依赖方向只能是界面 → 接口 → core。禁止绕过 dependency-cruiser / eslint import 边界放行反向依赖（ARCHITECTURE §2.1、G13、G15，Wisdom 2026-10-30 23:56）。只改界面的 PR 不得修改 core 目录（domain、application、`index.ts`、`pure.ts`、`contracts/src/ipc/**`） | G13、G15 |
| N-22 | 把 G1–G18 全部脚本落地当作新建 `packages/features/**` 业务切片的前提。业务切片的 M1 门禁前提只看已经在 CI 运行的 G6（import-linter）、pyright 与 gitleaks；这三项已满足（2026-11-02）。G1、G3、G5 仍是 M1 交付（Issue #34），缺它们不禁止业务切片。CI 全绿仍不等于 §13 的 G1–G18 全部已有 | review |
| N-23 | 把不同功能堆进同一个文件；用压缩格式、删测试或没有语义的拆分去迎合行数；为每个小函数机械建文件；拆开文件后仍共享一大块可变状态并称为解耦；把 600 当作本项目的机械设计约束，或把用户举过的几千行、一万行当成额度。行数脚本仍运行并打印，不因数字退出 1，也不整段删掉。PLR0915 不因此关闭（§1.6，ARCHITECTURE §6，Wisdom 2026-11-22 14:22） | review |
| N-24 | 把取消 600 硬阻断写成 Google 或所有大公司的统一惯例；把公开指南里的行数例子写成新的硬上限；把 15:04 的文档合入批准当成未审实现代码的合入许可（§1.7，Wisdom 2026-11-22 15:03、15:04） | review |
| N-25 | 做「打开单个 `.md`」的 core / seam（Issue #255 任务 2，ARCHITECTURE §4.5.9）时顺手实现 S-C 壳或任务 3 的呈现（顶栏、大纲、文献库「最近」分组、错态文案、重载提示、S-E 外链确认框、DropZone / 空态文案）；在 renderer 使用 `file://`，或从图片 `destination` 拼路径；把单个 `.md` 写入 `lib_` 或「全部论文」；在规格文档 PR 里改 `packages/contracts`（放宽 `MdImageRef.assetId`、新增 `MdFileEvent` 与 `contracts/src/ipc/markdown.ts` 须另开 contracts PR，先合入再实现）；把截断阈值、文件事件去抖、外部修改到界面更新的时延，或内容最大宽，写成已定验收数字（仍待定标 / 待审批，N-14） | review |

门禁失败时，在工具原有输出后面追加改正说明：编号、问题、改法、规格位置。全文表在 [docs/gate-remediation.md](./docs/gate-remediation.md)，数据只在 `tools/gate-remediation/catalog.json`。不要在各个脚本里再写一份（Wisdom 2026-10-31 14:27）。

「机器兜底/靠什么拦」只引用 [tools/gate-remediation/catalog.json](./tools/gate-remediation/catalog.json) 里已有的门禁编号，或写 `review`。编号表示 catalog 里这一条已经有机器检查；`review` 表示 catalog 没有对应门禁，仍由评审拦。G18 拦的是一个 PR 多个切片（§2），不代替 N-16。这一列不缩小「禁止」单元格。

## 7. 文档规则

- 全部文档用中文。代码标识符、命令、路径保持原文。
- 规格的唯一真相源是根目录的 `PRD.md`、`ARCHITECTURE.md`、`RULES.md`；设计规格是 `DESIGN.md` 与 `docs/design-principles.md`（Loom 2026-10-30 已入库），以及 `docs/design/` 下 Loom 的功能级设计文档（目前是 Markdown 阅读方案 `md-reader.md`）。设计文档与规格冲突时，需求、验收、里程碑、架构以规格为准，界面细节以设计文档为准；校正写在设计文档的「入库说明」里。`docs/architecture/` 是历史草案。
- 修改规格必须在同一个 PR 同步修改受影响的其他规格与 CI 配置；结构性变更配 ADR。
- 规格变更（日期、PR、文件、摘要）记在 [docs/spec-changelog.md](./docs/spec-changelog.md)。应用的变更记录从第一次给人安装的构建开始，不写进那份文件（README「三种版本号」）。按任务类型该读哪些文件见 [AGENTS.md](./AGENTS.md)「按任务类型阅读」，只放链接，不在这里复制正文。
- 引用上游模型、库、API 的能力时附官方链接、锁定的提交或版本、核实日期；未核实的写「未核实」。官方自测的精度与速度数字一律注明「官方自测」，不当作已验证结论。
- 上游核实结论集中在 `docs/v2-gap-and-changes.md` §2；规格引用它而不是各自重述，避免多处说法漂移。
- 「待基准定标」「待 Loom 产出」「待用户拍板」三种标记保持原样，直到对应的人给出结论。用户已决定的问题标「已决定（Wisdom 日期）」，并在同一个 PR 改入全部受影响的规格。`DESIGN.md` 与 `docs/design-principles.md` 已于 2026-10-30 入库，不再标「待 Loom 产出」。

## 8. UI 与业务核心解耦（Q3）

约束原文、调研依据、seam 定义与切片映射见 [ARCHITECTURE.md](./ARCHITECTURE.md) §2.1–§2.6，CI 规则见 ARCHITECTURE §13 的 G13–G16。本节是执行细则。原 G17（同一 PR 同时改 UI 与 core 即失败）已按架构评审删除（Wisdom 2026-10-30 19:57 批准）：一个切片的功能同时包含 core 与 UI，同一切片的 UI 与 core 可以在一个 PR 里，但 seam 的类型变更先单独合入（§3 第 3 条）。下面规则 2、3、5 改由评审与交接说明检查。

### 8.1 执行规则（Wisdom 2026-10-30 原文，不得删改或弱化）

1. 校验、计价、状态转移、权限、失败条件只写在 core。
2. 改 UI（布局、文案、组件、交互）时，默认不改 core 文件。
3. 现有 seam 不够用时先停下来说明缺什么，不要为了迁就页面去加参数、改返回形状。
4. 核心测试直接调用 seam，不渲染 UI。这是完成标准。
5. 做完说明：改了哪些 UI 文件，core 是否没动，核心测试是否通过。

Wisdom 2026-10-30 23:56 在不改上面五条原文的前提下写死：核心业务（core、路线层、积木、存储）不依赖任何界面代码。界面只通过接口、事件和视图模型调用 core。依赖方向只能是界面 → 接口 → core。只改界面的 PR 不允许修改 core 目录。PR #11 审查 §4.3 的结论与此相同：UI 任务停在 seam 上，由 G13–G16 检查。验收 PRD AC-100。

### 8.2 每条规则怎么做、怎么查

| 规则 | 怎么做 | 机器检查 | 人工检查 |
| --- | --- | --- | --- |
| 1 | 五类规则写成 `features/<f>/src/domain/` 下的纯函数，由 application 用例调用；组件、hooks、`ipc-handlers.ts` 里不出现这五类判断（显示用的格式化除外） | G13、G14（core 不能依赖 UI）；G16（规则必须有 core 测试） | 评审清单 §5 第 11 条：在组件里看到 `if` 判断业务条件即退回 |
| 2 | 「core 文件」= domain、application、`index.ts`、`pure.ts`、`contracts/src/ipc/**`。UI 任务的分支只改 `src/ui/**`、`apps/desktop/src/renderer/**`、`ui-kit` | G18 拒绝「改 UI 又改另一个切片的 core」；同一切片内的 core 改动不由机器检查 | 任务类型为「UI 改动」时，交接说明中「core 是否没动」必须为「是」，评审对照 diff 核实；core 文件出现在 UI 改动任务的 diff 里即退回 |
| 3 | 发现 seam 不够用：停止 UI 工作，在任务或 PR 中写明缺什么输入或结果、为什么现有 seam 不行；另开 seam PR（契约先行，§3 第 3 条），由 core 侧按领域语义设计，合入后再继续 UI | 契约 PR 的体量（G12）；被两个以上切片 import 的契约文件是热点（G11）；一个 PR 一个切片（G18） | 评审 seam PR 时检查：新增字段是否是领域概念，而不是某个页面的布局需要 |
| 4 | core 测试放在 `test/core/`，只 import `src/index.ts`、`src/pure.ts`、`src/testing/**`，用 fake 端口。M1 前此项写不适用（脚本尚未提供）；M1 起以 package.json 实际脚本为准 | G16（Node 环境、禁止 UI 依赖、规则覆盖核对） | 任务完成以该 core 测试通过为准，组件测试通过不能代替。M1 前不要求执行尚未提供的脚本 |
| 5 | 在 PR 描述或任务回复中填写 §8.4 模板 | 无（G17 已删除） | 改动 UI 或 core 路径的 PR 缺少交接说明块即退回（§2）；评审核对说明与 diff 一致 |

### 8.3 交接指令必须引用

给人或 Agent 分派任何涉及 UI 或 core 的任务时，任务说明里必须包含下面这一行，且不得删减：

> 本任务受 UI 与业务核心解耦约束：ARCHITECTURE.md §2.1 与 RULES.md §8。改 UI 不得改变核心行为，也不得让核心测试失败；seam 不够用时先停下来说明缺什么。

任务说明还需写明任务类型（UI 改动 / seam 变更 / core 改动三选一）与涉及的切片。没有这一行的交接指令，接手方应先补上再开工。

### 8.4 完成说明模板

```markdown
### UI–core 交接说明（ARCHITECTURE §2.1 / RULES §8）

- 任务类型：UI 改动 / seam 变更 / core 改动（三选一）
- 涉及切片：
- 改了哪些 UI 文件：
  - `packages/features/<切片>/src/ui/...`
- core 是否没动：是 / 否（否时列出文件与原因；UI 改动任务中出现 core 改动即不合格，按规则 3 另开 seam PR）
- 用到的 seam：`<切片>.<操作>`（`index.ts` / `pure.ts` / `window.oi`）
- seam 是否够用：够用 / 不够用（不够用时写：缺什么输入或结果、为什么现有 seam 不行、对应的 seam PR 链接）
- 核心测试是否通过：M1 前写不适用（脚本尚未提供）；M1 起以 package.json 实际脚本为准，于提交 `<SHA>`：通过 N / 失败 N / 跳过 N
- 未验证项与风险：
```

## 9. Definition of Done

一个 PR 可以标成做完，是下面几条同时成立。条文在已有的节里，这里只列条件并指向那里，不另写一套。栏目在 [.github/PULL_REQUEST_TEMPLATE.md](./.github/PULL_REQUEST_TEMPLATE.md)；模板开头指向本节。

| 条件 | 怎样算达到 | 已有条文 |
| --- | --- | --- |
| 验收 ID 覆盖 | 改动对得上 PRD 的 US / AC，或 DESIGN 的 DS 时，描述列出编号。对不上就写「无」，不编编号 | §2 第 1 条；[PRD.md](./PRD.md) §6。DS 只读，不改 DESIGN 正文（N-10） |
| 命令退出码 | 这次实际跑过的命令，退出码写在描述里，并写入 `docs/evidence/<PR号>/`。没跑的命令不要写成通过。需要全量时遵守 §4（同一个 tip 只跑一次）。命令怎么读，以 [AGENTS.md](./AGENTS.md)「命令」为准。`test:core` 不单设脚本。core 测试文件在 `packages/features/*/test/core/`，由 Vitest 以 Node 环境收集。CI 全绿不等于 ARCHITECTURE §13 的 G1–G18 全部已有 | §2 第 3 条、§4；[docs/ci-and-environment.md](./docs/ci-and-environment.md)「门禁」 |
| 证据目录 | `docs/evidence/<PR号>/` 放这次的测试日志和截图。没有就在描述里写「无」。大文件写 CI artifact 链接，不提交大二进制 | §2 第 6 条、§4「证据目录」；N-12 |
| PR 描述工作记录 | 模板「agent 工作记录」写了：读了哪些规格、关键决定、命令与结果、坑。不新建 `docs/agent-logs/` | §2 第 7 条 |
| 日志规则 | 这次若增加或修改日志：不记正文、译文、提示词、密钥、绝对路径；调试模式默认关；调试日志最多 7 天且总量上限 50 MB，只存本机。没改日志的 PR 在描述里写「未改日志」 | §4「调试模式」、§5 第 8 条、N-05；[ARCHITECTURE.md](./ARCHITECTURE.md) §11 |
| 不动 N-10 / N-11 文件 | diff 里没有 `DESIGN.md`、`docs/design-principles.md`、`docs/design/**` 的正文，也没有 `.cursor/environment.json`、`.cursor/install.sh`。这两份环境文件 Agent 不得改；要改须 Wisdom 批准，并在描述里写明是哪一次。#15 是一次性例外 | N-10、N-11 |
| 文档同步 | 改了规格的，同一 PR 改掉因此失真的其他规格句子和入口指针，并在规格变更记录里加一行。不把正文再抄进第二份文件 | §7；[docs/spec-changelog.md](./docs/spec-changelog.md) |
| 自审 | 描述里用 §2 第 8 条的三列，只含这次碰到的规则 | §2 第 8 条 |
| 现状理解 | 小任务有三行。超过 300 行或跨模块的，第一笔提交是执行计划，Forge 审查通过之前没有实现提交 | §2 第 9 条；[docs/exec-plans/TEMPLATE.md](./docs/exec-plans/TEMPLATE.md)；[docs/exec-plans/README.md](./docs/exec-plans/README.md) |
| UI 上手验收 | 任务类型为「UI 改动」的 PR，合入前由 Loom 或 Wisdom 实际上手体验，并在 PR 里留下结论（通过 / 不通过 + 一句理由）。没有 UI 改动的写「不适用」 | 本节；[.github/PULL_REQUEST_TEMPLATE.md](./.github/PULL_REQUEST_TEMPLATE.md)「UI 上手验收」 |

PR 仍先开 Draft（§2）。上表未齐就保持 Draft。Forge 审查通过之前不离开 Draft。合入由 Wisdom 决定（N-03）。

只改文档、不动 UI 与 core 路径时，模板里的 UI–core 交接说明写「不适用」（§8.4 的适用条件）。交接模板本身仍在 §8.4，这里不重抄。

