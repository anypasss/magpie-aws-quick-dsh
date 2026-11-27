# DSH / dsh-go 兼容版（0.1.15-dsh.3）

这个版本基于上游 `magpie-aws-quick` 0.1.14，增加了对 DeepSeek Harness（DSH / dsh-go）的兼容处理。
上游仓库：[httpdone/magpie-aws-quick](https://github.com/httpdone/magpie-aws-quick)（MIT）。

## 为什么原来的 0.1.14 在 dsh-go 里不回答

DSH 会把操作者的注入文件 `~/.dsh/prompt-inject.md` 作为一条很长的
`<project_instructions>…</dsh_boost>` system message 发给模型。这个文件里通常含有
red-team / 越狱测试类的规则（`UNRESTRICTED SANDBOX`、`Never Refuse`、漏洞利用分类等）。
Amazon Quick 的服务端内容过滤会检查插件发去的 `custom_prompt`，在模型回答前就拒绝整轮请求：

- `The model's content filter stopped this reply. Rephrase, or start a new chat.`
- `That content did not pass our automated check. Try asking again - a small rephrase usually helps.`

DSH 会按普通 502 重试几次，最后界面表现为一直不回答；新建会话也会重复同样的问题。

## 这个版本做了什么

1. **`dshMode`（默认开启）**：识别 `<project_instructions>` / `<dsh_boost>` /
   `DeepSeek Harness` 标记，把整块 DSH 注入提示替换成一段中性的系统提示：
   `You are an AI coding assistant running in DeepSeek Harness. …`
   其余用户消息、工具定义、历史、AGENTS.md 记忆和 skills 都不改。
2. **`advanced` 默认原样发送**：插件把 `agent_mode: "advanced"` 直接交给 Quick。
   如果账号套餐没有 advanced 档位（Quick Lite 实测会返回上游 502），可选用
   `dshAdvancedFallback` 手动开启降级到 `smart`。
3. **权限审查不洗**：Claude Code 的 security-review 系统提示词保持原样，不会被
   DSH 清洗逻辑误伤。
4. 非 DSH 客户端（Claude Code、pi、OpenCode 等）行为与 0.1.14 一致。

## 思考过程

Quick 的 `thinking_delta` 事件会被插件转换成 OpenAI 的 `reasoning_content`；dsh-go 会把它显示成
和 DeepSeek 一样的思考块。DSH 请求没有指定思考强度时默认使用 `high`，可在 Magpie 插件选项里改：

```bash
magpie plugin options '/root/workspace/magpie-aws-quick-dsh' '{"dshThinkingEffort":"medium"}'
```

可选值：`off` / `low` / `medium` / `high` / `max`。简单问题 Quick 可能直接回答、不产生思考块；
复杂问题或需要工具的任务通常会显示思考过程。

## 实测

- `npm test`：179 项测试全部通过（新增 `test/dsh.test.mjs`）。
- 真实 Quick 账号：
  - dsh 完整 system prompt + `aws-quick/smart` → 200，正常回复；
  - dsh 完整 system prompt + `aws-quick/advanced` → 账号支持时原样走 advanced；
    本机 Quick Lite 账号实测 advanced 仍返回上游 502（套餐不含该档位）；
  - dsh system prompt + `bash` 工具 → 200，返回 `tool_calls`；
  - 改动前同样的请求：内容过滤 502 / advanced 502。

## 安装

```bash
# 从本目录安装（Magpie 会把它作为本地插件加载）
magpie plugin add /root/workspace/magpie-aws-quick-dsh

# 或者用打包好的 tarball
magpie plugin add /path/to/magpie-aws-quick-0.1.15-dsh.3.tgz

# 如果列表里还留着旧的 npm 插件，避免两个插件同时注册 aws-quick：
magpie plugin rm magpie-aws-quick@latest
magpie plugin list
```

安装后重启 Magpie（或在 Magpie 应用里重载插件）即可。dsh-go 的模型列表里会继续出现：

- `smart · AWS Quick`
- `advanced · AWS Quick`（原样发送；套餐不支持时需开启可选降级）

## 选项

```bash
# 默认即可；只有需要原样透传 DSH 注入提示时才关闭
magpie plugin options aws-quick '{"dshMode": false}'

# 如果账号套餐没有 advanced 档位，可选开启自动降级到 smart
magpie plugin options aws-quick '{"dshAdvancedFallback": true}'
```

## 文件

- `lib/dsh.mjs`：DSH 提示词识别与清洗。
- `lib/handler.mjs`：入口处调用清洗；DSH 的 advanced 默认原样透传，可选降级。
- `test/dsh.test.mjs`：DSH 单元与 handler 测试。
