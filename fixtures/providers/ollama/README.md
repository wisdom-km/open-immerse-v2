# ollama 样例

合成数据。假 Key 前缀 `oitest_`。没有真实论文页面。

来源：

- 本机 Ollama 作为 `openai-chat` 回环服务商，见 ARCHITECTURE §7.9.5 第 7 条
- 基线：`fixtures/providers/openai-chat-baseline/`

脱敏规则：与 openai-chat 基线相同。本目录只记录差异：Base URL `http://127.0.0.1:11434/v1`。回环地址不算外发。预置模型清单仍标未核实，契约测试用合成 `modelId`。
