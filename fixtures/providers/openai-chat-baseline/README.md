# openai-chat 基线样例

合成数据。假 Key 前缀 `oitest_`。没有真实论文页面。

来源：

- OpenAI Chat Completions：https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create （查阅日期 2026-12-20）
- 架构核实底稿：`docs/v2-gap-and-changes.md` §2.10（2026-10-30）

脱敏规则：请求与响应不含真实 Key、不含用户论文正文。走 `openai-chat` 的其他服务商只在各自目录写与本基线的差异。
