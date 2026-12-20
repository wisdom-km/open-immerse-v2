# 执行计划

超过 300 行，或跨模块，才复制本模板。本任务只改 `packages/providers/`（以及本计划与日后证据目录），但实现加测试会超过 300 行，按 RULES §2 写本计划。基线 `origin/main@1fbafed`（C0 #289 已合入）。任务来源 Issue #288 阶段 1 切片 1。

Wisdom 2026-12-20 19:31 批准的是阶段 0，见 [docs/approvals.md](../approvals.md)。阶段 1 开工指令来自 Issue #288 评论（C0 合入后并行拉起阶段 1）。本计划不把阶段 1 写成已获单独合入批准。

## 现状理解

- 已有行为：`packages/providers` 是 M1 空包，`src/index.ts` 只有 `export {}`。`packages/contracts` 已有 `provider.ts`、`provider-config.ts`（三格式 `ChatApiFormat` 与 `ProviderRegistryRecord`）、`egress.ts`、`budget.ts`。`platform-node` 还没有 `http/http-client.ts`。根 `vitest.config.ts` 的 include 不含 `packages/providers`。
- 相关的节：PRD §3.5、§8.2、AC-64；ARCHITECTURE §4.1、§7.0、§7.8、§7.9、§7.12、§15.4；RULES §1.1、§4、§5 第 17–18 条、N-05、N-12。
- 还没做的部分：三格式适配器、注册表、鉴权头、ChatTransport、合成夹具与单测。OCR 格式、budget / settings / translation 切片、装配根接线不在本切片。

## 计划 / 实际

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 按 §7.9.2 建目录：registry、formats、auth、http、transports、testing | 已按该树落地；另拆 `json.ts`、`failure.ts`、`images.ts`、`resolve-chat.ts`、`formats/dispatch.ts` | `packages/providers/src/` |
| 2 | 注册表登记对话类服务商，默认端点与 `provider-config.ts` 对齐；Gemini 默认 `gemini-generate-content` | openai / anthropic / gemini / zhipu / qianfan / ollama；Gemini 备选 `openai-chat`；`listPresets` 产出 `ProviderRegistryRecord` | `packages/providers/test/registry.test.ts` |
| 3 | 实现 `openai-chat`、`anthropic-messages`、`gemini-generate-content`：文本与图片、usage、错误映射、超时与 AbortSignal、主机白名单 | 三格式 request/response/stream/errors 已实现；Gemini JSON 用 `inlineData`/`mimeType`（2026-12-20 官方 REST） | 三份格式单测 |
| 4 | ChatTransport：Reservation、EgressCheck、能力闸门、密钥只在请求头 | `send` 要求 Reservation；`ask`/`refused`/主机不在白名单时请求为 0 并释放预留；`vision: false` 带图请求为 0；`streaming: false` 改非流式 | `packages/providers/test/transport-gates.test.ts` |
| 5 | 合成 mock fetch 夹具与单测；针对性 vitest、typecheck、lint、check:format、check-arch-graph | 夹具在 `src/testing/`；29 条单测通过；上述命令退出码均为 0。未跑全量 vitest | 开 PR 后写入 `docs/evidence/<PR号>/` |

## 决策记录（Decision Log）

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| Q-M4-1/2/3 全部选 A，并启动 C0 | 「按推荐全部批准：Q-M4-1/2/3 全部选 A，同步规格漂移并创建 M4 追踪 Issue，立即启动阶段 0（C0 规格与契约 PR）。」 | 2026-12-20 19:31 | Wisdom，卡 `t4126s22447` |
| 本切片不改根 vitest include、不改 contracts、不改 platform-node | 任务目录边界；并行切片零重叠。针对性测试用包内 vitest 配置跑 `packages/providers/test` | 2026-12-20 | 任务说明 |
| `providers-boundary` 允许 `packages/providers/` 内部互相 import | 空包只有 `index.ts` 时，规则把包内 import 也判成越界。实现 §7.9.2 目录后 G5 失败 92 条。修正后仍禁止 adapters / main 以外的包导入 providers | 2026-12-20 | CI `node` 与 `worker-health-windows` |
| fetch 使用 `redirect: "error"`；根 vitest 收集 `packages/providers/test`；流式中途超时/取消记 `timeout` | 防止重定向逃出主机白名单；CI 要实际跑这批测试；`ProviderFailure` 无 `cancelled`，取消与超时同记 `timeout` | 2026-12-20 | PR #295 后续批准 |
| HTTP 经可注入 `fetch`，不在本包重做 platform-node HTTP 客户端 | `platform-node/src/http/http-client.ts` 仍是计划路径；本切片不能改该包 | 2026-12-20 | 仓库现状 |
| 图片字节由注入的 `ChatImageSource` 按 `assetId` 读取 | `ChatRequest` 的图片部分只有 `assetId`，契约本切片不能改 | 2026-12-20 | `packages/contracts/src/provider.ts` |
| `anthropic-version` 锁定 `2026-10-21` | 2026-12-20 查阅官方 versioning 页，现行版本即此值；差异清单 §2.10 原「未核实」在实现时按当时文档锁定 | 2026-12-20 | ARCHITECTURE §7.9.6 |
| 不自动重试 | 重试只允许在预留与额度信封内（§7.8）；本切片只映射 `retryable`，由调用方决定 | 2026-12-20 | ARCHITECTURE §7.9.5 |
| OCR 的 `createOcrTransport` 本切片返回明确失败、请求为 0 | 任务只要对话类三格式；`baidu-ocr` / `zhipu-layout-parsing` 属 M6c | 2026-12-20 | 任务说明与 PRD §8 |

## 证据链接

- `docs/evidence/295/`：针对性命令记录

## 自检

- [x] 影响 arch / prd 吗？影响就在同一个 PR 里更新。本切片不改规格。
