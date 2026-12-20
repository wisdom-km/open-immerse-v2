# zhipu 样例

合成数据。假 Key 前缀 `oitest_`。没有真实论文页面。

来源：

- 智谱对话补全：https://docs.bigmodel.cn/api-reference/%E6%A8%A1%E5%9E%8B-api/%E5%AF%B9%E8%AF%9D%E8%A1%A5%E5%85%A8 （查阅日期 2026-12-20）
- 基线：`fixtures/providers/openai-chat-baseline/`

脱敏规则：与 openai-chat 基线相同。本目录只记录差异：Base URL `https://open.bigmodel.cn/api/paas/v4`，流式同样以 `[DONE]` 结束。预置对话模型清单仍标未核实，契约测试用合成 `modelId`。
