# Claude模型切换器

跨平台的 Claude Code 模型/提供商切换工具，支持 **桌面应用 (Electron)** 和 **浏览器网页模式**。可在 Windows 和 macOS 上使用。

## 功能

- 切换提供商（火山引擎 / 阿里百炼）
- 切换模型预设（支持多模型选择和自定义模型）
- API Key / Auth Token 输入并保存到 `ANTHROPIC_AUTH_TOKEN`
- Claude Hooks 开/关控制
- 实时显示当前模型和提供商状态
- 支持两种运行方式：
  - **桌面模式** — Electron 全屏界面
  - **Web 模式** — 浏览器访问 `http://127.0.0.1:3456`
- CLI 命令行模式（脚本化操作）

## 系统要求

- **桌面模式**: Windows 7+ 或 macOS 10.15+，Node.js 18.x+
- **Web 模式**: 任意操作系统，Node.js 18.x+，任意浏览器
- npm 包管理器

## 安装

```bash
npm install
```

## 使用方式

### 桌面应用模式

```bash
npm start
```

### 浏览器 Web 模式（推荐 macOS 使用）

```bash
npm run web
```

然后在浏览器中打开：

```
http://127.0.0.1:3456
```

### 命令行模式

```bash
# 显示当前模型
node cli.js getModel

# 显示当前提供商
node cli.js getProvider

# 设置提供商（自动选择默认模型）
node cli.js setProvider volcengine

# 设置提供商并指定模型
node cli.js setProvider qwen "深度架构/反思"

# 显示配置路径
node cli.js getConfigPath

# 显示完整配置
node cli.js getSettings

# 列出所有提供商和模型
node cli.js listProviders
```

## 预设模型

| 提供商 | 显示名称 | 模型值 | 用途 |
|--------|----------|--------|------|
| 火山引擎 | 默认最新 | ark-code-latest | 日常编码 |
| 火山引擎 | GLM 5.1 | glm-5.1 | 深度推理 |
| 火山引擎 | MiniMax M2.7 | minimax-m2.7 | 通用任务 |
| 阿里百炼 | 主力写代码 | qwen3-coder-plus | 日常编码 |
| 阿里百炼 | 深度架构/反思 | glm-5 | 架构设计 |
| 阿里百炼 | 产品/文档/跨角色 | qwen3.5-plus | 文档生成 |

## 构建可执行文件

```bash
# Windows 安装包
npm run build:win

# macOS DMG
npm run build:mac

# 全平台构建
npm run build
```

## 工作原理

该应用直接修改 `~/.claude/settings.json` 文件。切换提供商时：

1. **火山引擎**：写入火山引擎的 `ANTHROPIC_BASE_URL` 和所选 `ANTHROPIC_MODEL`
2. **阿里百炼**：保留用户现有 `ANTHROPIC_BASE_URL`，写入所选 `ANTHROPIC_MODEL`
3. **API Key / Auth Token**：如果输入框非空，会保存到 `ANTHROPIC_AUTH_TOKEN`；留空则保留现有 token
4. **API Base URL**：如果输入框非空，会保存到 `ANTHROPIC_BASE_URL`；留空时火山引擎使用默认地址，阿里百炼保留现有地址
5. **自定义模型**：直接把输入值写入 `ANTHROPIC_MODEL`，不会加入预设列表

> 注意：API Key 会明文保存到本机 `~/.claude/settings.json`，这是 Claude Code 读取环境变量所需的配置方式。切换供应商时建议输入对应供应商的 Key。切换供应商时也建议确认 API Base URL 是否属于对应供应商。
>
> 注意：阿里云百炼官方文档提供的 `https://dashscope.aliyuncs.com/compatible-mode/v1` 是 OpenAI 兼容地址，不等同于 Claude Code 所需的 Anthropic/Claude 兼容 `ANTHROPIC_BASE_URL`。使用阿里百炼时，请确保已有 Base URL 指向可用于 Claude Code 的兼容网关。

修改后需要重启 Claude Code 生效。

## Web 模式安全说明

Web 模式在本地启动 HTTP 服务器，提供以下安全保护：

- 仅监听 `127.0.0.1`（不暴露到局域网）
- POST 请求需要随机 CSRF 令牌
- Host 头严格验证
- 请求体大小限制（64KB）
- 不暴露 API token 或完整配置

## Electron 安全说明

从 v1.0 起已启用：

- `contextIsolation: true`
- `nodeIntegration: false`
- 受限的 preload 桥接（仅暴露白名单 IPC 方法）

## CLI 参考

| 命令 | 说明 |
|------|------|
| `getModel` | 显示当前模型 |
| `setModel <name>` | 设置模型（向后兼容） |
| `getProvider` | 显示当前提供商 |
| `setProvider <id> [model]` | 设置提供商和可选模型 |
| `listProviders` | 列出所有提供商 |
| `getSettings` | 显示完整配置文件 |
| `getConfigPath` | 显示配置路径 |

## macOS 注意事项

- 配置文件位于 `/Users/<用户名>/.claude/settings.json`
- Web 模式可在 Safari / Chrome 中直接访问
- 支持 `CLAUDE_HOME` 环境变量覆盖配置目录

## 故障排除

- **构建失败**：在 Windows 上尝试以管理员身份运行
- **Web 模式端口占用**：设置 `PORT=3457 npm run web` 指定其他端口
- **配置文件写入失败**：检查 `~/.claude/` 目录权限

## 许可证

MIT License