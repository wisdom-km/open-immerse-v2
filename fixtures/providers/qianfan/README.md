# qianfan 样例

合成数据。假 Key 前缀 `oitest_`。没有真实论文页面。

来源：

- 百度千帆视觉理解：https://cloud.baidu.com/doc/qianfan-api/s/rm7u7qdiq （查阅日期 2026-12-20）
- 基线：`fixtures/providers/openai-chat-baseline/`

脱敏规则：与 openai-chat 基线相同。本目录只记录差异：Base URL `https://qianfan.baidubce.com/v2`，错误体 `{code, message, type}`。预置对话模型清单仍标未核实，契约测试用合成 `modelId`。
