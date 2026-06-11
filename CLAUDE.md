# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with this repository.

## Commands

### Install dependencies
```bash
npm install
```

### Run Electron development
```bash
npm start
# or
electron .
```

### Run browser web mode
```bash
npm run web
# then open http://127.0.0.1:3456
```

### Build executable
```bash
npm run build
# or for Windows only
npm run build:win
# or for macOS only
npm run build:mac
```

### Command-line usage
```bash
node cli.js getModel              # Show current model
node cli.js setModel <modelName>  # Set new model
node cli.js getSettings           # Show full settings
node cli.js getConfigPath         # Show config file path
```

## Architecture

This is a Claude Code model switcher desktop application built with Electron. It provides both GUI and CLI interfaces to quickly switch between different LLM models in Claude Code settings.

### Structure

- **main.js** - Electron main process entry point; handles window creation and IPC handlers for reading/writing config files
- **index.html** - Shared Electron/browser UI; contains all HTML/CSS/JavaScript for the graphical interface
- **cli.js** - Command-line interface tool for scripted access
- **GlobalSettingsManager.js** - Utility class for reading and modifying `~/.claude/settings.json`
- **appService.js** - Shared provider/model/hooks service used by Electron IPC and web APIs
- **webServer.js** - Localhost HTTP server for browser access

### Key Files

| File | Purpose |
|------|---------|
| `main.js` | Electron main process, IPC handlers for provider/model/hooks operations |
| `index.html` | Shared full-screen GUI for Electron and browser access |
| `cli.js` | CLI entry point with commands for get/set model |
| `GlobalSettingsManager.js` | Reads/updates `settings.json` at `~/.claude/settings.json` (`/Users/<user>/.claude/settings.json` on macOS) |
| `appService.js` | Shared service for provider/model/hooks operations |
| `webServer.js` | Localhost web server for browser mode |

### How it works

The app modifies the `ANTHROPIC_MODEL` parameter in Claude Code's `settings.json` file:
- Updates both `config.env.ANTHROPIC_MODEL` and `config.ANTHROPIC_MODEL` for compatibility
- Creates the file and directory if they don't exist
- Changes take effect after restarting Claude Code

### Default preset models (GUI only)

| Display Name | Model Value | Use Case |
|--------------|-------------|----------|
| 主力写代码 | qwen3-coder-plus | Daily coding |
| 深度架构/反思 | glm-5 | Architecture design, reflection |
| 产品/文档/跨角色 | qwen3.5-plus | Product, documentation, cross-role tasks |

### Dependencies

- `electron` - Desktop application framework (v41+)
- `electron-builder` - Build tool for creating executables (v26+)
- `fs-extra` - File system utilities (used by main process)
