# providers 契约测试夹具

全部是合成数据。假 Key 前缀 `oitest_`。图片是 1×1 PNG，不是论文页面。

样例正文在仓库根目录 `fixtures/providers/<vendor>/`。每个目录的 `README.md` 记来源文档链接、查阅日期与脱敏规则。

共享套件按能力拆开：`chat`、`vision`、`streaming`、`errors`、`auth`、`budget-egress`。OCR 格式不在本切片，`suite-ocr.ts` 只锁住当前入口失败。每个对话格式跑它支持的套件；每条注册表记录至少跑 `auth` 与 `errors`。

来源文档与查阅日期：

- OpenAI Chat Completions：https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create （2026-12-20）
- Anthropic Messages：https://platform.claude.com/docs/en/api/messages/create （2026-12-20）；`anthropic-version` 见 https://platform.claude.com/docs/en/api/versioning （2026-12-20）
- Gemini generateContent：https://aistudio.google.com/api-reference/generate-content/generate-content （2026-12-20）
- 架构核实底稿：`docs/v2-gap-and-changes.md` §2.10（2026-10-30）
