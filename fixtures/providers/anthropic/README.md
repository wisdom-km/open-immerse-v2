# anthropic 样例

合成数据。假 Key 前缀 `oitest_`。没有真实论文页面。

来源：

- Anthropic Messages：https://platform.claude.com/docs/en/api/messages/create （查阅日期 2026-12-20）
- `anthropic-version`：https://platform.claude.com/docs/en/api/versioning （查阅日期 2026-12-20）
- 流式事件：`message_start`、`content_block_delta`、`message_delta`、`message_stop`
- 用量：`message_start.usage.input_tokens` 与 `message_delta.usage.output_tokens`

脱敏规则：样例不含真实 Key。流式用量按官方分段回报改写，缺字段时契约测试期望 `"unknown"`。
