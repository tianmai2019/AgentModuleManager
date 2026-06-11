# AgentModuleManager · Claude / AI 工具配置管理器

<p align="center">
  <b>少折腾，快切换，一次配置，多工具复用。</b><br>
  面向 Claude Code 与多类 AI 编程工具的本地模型供应商管理面板。
</p>

<p align="center">
  <a href="#中文">中文</a> · <a href="#english">English</a>
</p>

---

## 中文

AgentModuleManager 是一个本地运行的 Claude Code / AI 工具配置管理器。它把模型、供应商、API Key、Base URL、Hooks 控制这些分散配置集中到一个清晰的后台式面板里，让你不再反复手改 `settings.json`。

它特别适合国内网络和国内大模型服务商场景：预置多家常用供应商，一键切换模型和网关地址，降低接入大厂账号的折腾成本。

> 当前项目重点支持 Claude Code 配置管理；后续目标是参考 ccswitch 的思路，检测电脑中安装的 AI 工具，并支持多选/全选后批量配置。

## 核心亮点

- **后台式管理面板**：左侧供应商/工具导航，右侧集中配置。
- **10 家常见供应商预置**：国内供应商优先，配置来自 [config.json](config.json)。
- **动态模型列表**：界面目录和模型选项都从 [config.json](config.json) 自动读取。
- **自定义模型**：预设不够用时，直接输入模型名。
- **API Key / Auth Token 管理**：写入 `ANTHROPIC_AUTH_TOKEN`。
- **API Base URL 管理**：写入 `ANTHROPIC_BASE_URL`。
- **Claude Hooks 控制**：一键开启/关闭 `~/.claude/scripts/hooks`。
- **桌面 + Web 双模式**：Electron 桌面版和本地浏览器版共用同一套界面。
- **适合无管理员权限环境**：可用 Web 模式；后续可构建 portable 免安装版本。

## 支持的供应商

当前 [config.json](config.json) 预置 10 家常见供应商：

| 顺序 | 供应商 | 默认模型 |
|---:|---|---|
| 1 | 阿里百炼 | `qwen3-coder-plus` |
| 2 | 火山引擎 | `ark-code-latest` |
| 3 | DeepSeek | `deepseek-chat` |
| 4 | 智谱 AI | `glm-4-plus` |
| 5 | Moonshot / Kimi | `moonshot-v1-32k` |
| 6 | 百度千帆 / 文心一言 | `ernie-4.0-8k` |
| 7 | 腾讯混元 | `hunyuan-turbos-latest` |
| 8 | MiniMax | `MiniMax-M2` |
| 9 | OpenAI | `gpt-4.1` |
| 10 | Anthropic Claude | `claude-opus-4-8` |

> 注意：不少国内供应商提供的是 OpenAI 兼容 API。Claude Code 使用 `ANTHROPIC_BASE_URL` 时，需要确认你的网关是否兼容 Anthropic/Claude API 格式。

## 快速开始

### 安装依赖

```bash
npm install
```

### 桌面模式

```bash
npm start
```

### Web 模式

```bash
npm run web
```

然后打开：

```text
http://127.0.0.1:3456
```

Web 模式只监听本机 `127.0.0.1`，适合不能安装软件或只想临时配置的环境。

## 命令行模式

```bash
# 显示当前模型
node cli.js getModel

# 显示当前提供商
node cli.js getProvider

# 设置模型
node cli.js setModel qwen3-coder-plus

# 设置提供商并使用默认模型
node cli.js setProvider ALI

# 设置提供商并指定模型显示名
node cli.js setProvider VOLCENGINE "默认模型"

# 列出所有供应商和模型
node cli.js listProviders

# 显示配置文件路径
node cli.js getConfigPath
```

## 工作原理

应用会修改 Claude Code 读取的用户级配置文件：

```text
~/.claude/settings.json
```

写入内容包括：

- `ANTHROPIC_MODEL`
- `ANTHROPIC_AUTH_TOKEN`
- `ANTHROPIC_BASE_URL`
- `agentModuleManager.selectedProvider`

切换后通常需要重启 Claude Code 或重新打开会话。

## 配置文件

供应商和模型来自项目根目录的 [config.json](config.json)：

```json
{
  "ALI": {
    "NAME": "阿里百炼",
    "ANTHROPIC_AUTH_TOKEN": "YOUR_ALI_DASHSCOPE_API_KEY",
    "ANTHROPIC_MODEL": "qwen3-coder-plus",
    "ANTHROPIC_BASE_URL": "https://dashscope.aliyuncs.com/compatible-mode/v1",
    "OTHER_MODELS": ["qwen-plus", "qwen-max"]
  }
}
```

占位符 Key 不会被当作真实 Key 写入。你可以按自己的网关情况调整 Base URL 和模型列表。

## 安全说明

- API Key 会明文保存到本机 `~/.claude/settings.json`，这是 Claude Code 读取环境变量所需的方式。
- Web 模式仅监听 `127.0.0.1`。
- POST 请求使用 CSRF token。
- 不通过接口返回完整 token 或完整 settings 内容。
- Electron 使用 `contextIsolation: true` 和 `nodeIntegration: false`。

## 构建

```bash
# Windows
npm run build:win

# macOS
npm run build:mac

# 全平台
npm run build
```

如果公司电脑没有管理员权限，建议优先使用 Web 模式，或后续构建 portable 免安装版本。

## 路线图

- [x] 多供应商配置
- [x] 动态读取 [config.json](config.json)
- [x] 模型 / API Key / Base URL 管理
- [x] Claude Hooks 控制
- [ ] 检测本机已安装的 AI 工具
- [ ] 多选 / 全选 AI 工具
- [ ] 一键批量写入供应商配置
- [ ] portable 免安装发布包

## 许可证

MIT License

---

## English

AgentModuleManager is a local configuration manager for Claude Code and AI coding tools. It brings provider selection, model switching, API keys, Base URLs, and hooks control into one clean admin-style panel, so you do not need to keep editing `settings.json` by hand.

The project is designed for users who switch between multiple AI providers, especially domestic providers in China. Provider and model options are loaded dynamically from [config.json](config.json).

## Highlights

- **Admin-style UI** with sidebar navigation and focused configuration panels.
- **10 preconfigured providers**, with Chinese providers listed first.
- **Dynamic provider/model options** loaded from [config.json](config.json).
- **Custom model input** for unsupported or private model names.
- **API Key / Auth Token management** via `ANTHROPIC_AUTH_TOKEN`.
- **API Base URL management** via `ANTHROPIC_BASE_URL`.
- **Claude Hooks toggle** for enabling/disabling local hooks.
- **Electron desktop mode + local Web mode**.
- **Friendly for locked-down company machines** via local Web mode and future portable builds.

## Quick Start

```bash
npm install
npm run web
```

Open:

```text
http://127.0.0.1:3456
```

Or run the Electron desktop app:

```bash
npm start
```

## How It Works

The app updates the user-level Claude Code settings file:

```text
~/.claude/settings.json
```

It writes:

- `ANTHROPIC_MODEL`
- `ANTHROPIC_AUTH_TOKEN`
- `ANTHROPIC_BASE_URL`
- `agentModuleManager.selectedProvider`

A restart of Claude Code or a new session is usually required after switching.

## Security Notes

- API keys are stored in plaintext in the local `~/.claude/settings.json` file.
- Web mode listens only on `127.0.0.1`.
- POST requests are protected by CSRF tokens.
- Raw tokens are not returned by the UI APIs.
- Electron runs with `contextIsolation: true` and `nodeIntegration: false`.

## License

MIT License
