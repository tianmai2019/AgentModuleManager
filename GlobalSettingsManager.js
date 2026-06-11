const fs = require('fs');
const os = require('os');
const path = require('path');

const PROVIDER_CONFIG_PATH = path.join(__dirname, 'config.json');
const PLACEHOLDER_PATTERN = /^(xxx|your[_-].+|.+_api_key|.+_auth_token)$/i;

function sanitizeConfigValue(value) {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmedValue = value.trim();
  if (!trimmedValue || PLACEHOLDER_PATTERN.test(trimmedValue)) {
    return null;
  }

  return trimmedValue;
}

function createModelMap(defaultModel, otherModels) {
  const models = {};
  const addModel = (label, model) => {
    const modelName = sanitizeConfigValue(model);
    if (!modelName || Object.values(models).includes(modelName)) {
      return;
    }
    models[label] = modelName;
  };

  addModel('默认模型', defaultModel);
  if (Array.isArray(otherModels)) {
    otherModels.forEach(model => addModel(model, model));
  }

  return models;
}

function normalizeProviderConfigs(rawConfig) {
  return Object.keys(rawConfig).reduce((configs, providerId) => {
    const provider = rawConfig[providerId] || {};
    return {
      ...configs,
      [providerId]: {
        name: provider.NAME || providerId,
        env: {
          ANTHROPIC_AUTH_TOKEN: sanitizeConfigValue(provider.ANTHROPIC_AUTH_TOKEN),
          ANTHROPIC_BASE_URL: sanitizeConfigValue(provider.ANTHROPIC_BASE_URL),
          ANTHROPIC_MODEL: null
        },
        baseUrlOptions: provider.BASE_URL_OPTIONS || {},
        models: createModelMap(provider.ANTHROPIC_MODEL, provider.OTHER_MODELS)
      }
    };
  }, {});
}

function loadProviderConfigs() {
  try {
    const data = fs.readFileSync(PROVIDER_CONFIG_PATH, 'utf8').replace(/^﻿/, '');
    return normalizeProviderConfigs(JSON.parse(data));
  } catch (error) {
    console.error('Error reading provider config file');
    return {};
  }
}

function getClaudeDir() {
  return process.env.CLAUDE_HOME || path.join(os.homedir(), '.claude');
}

function getSettingsPath() {
  return path.join(getClaudeDir(), 'settings.json');
}

function getHooksPath() {
  return path.join(getClaudeDir(), 'scripts', 'hooks');
}

function getDisabledHooksPath() {
  return path.join(getClaudeDir(), 'scripts', 'hooks.disabled');
}

function writeJsonFileAtomic(filePath, data) {
  const tempPath = `${filePath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2));
  fs.renameSync(tempPath, filePath);
}

/**
 * 全局设置管理器类
 * 用于管理 Claude Code 的全局设置文件
 */
class GlobalSettingsManager {
  constructor() {
    this.settingsPath = getSettingsPath();
    this.providerConfigs = loadProviderConfigs();
  }

  /**
   * 确保配置目录存在
   */
  ensureConfigDir() {
    const configDir = path.dirname(this.settingsPath);
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
  }

  /**
   * 读取全局设置
   */
  readSettings() {
    try {
      if (fs.existsSync(this.settingsPath)) {
        const data = fs.readFileSync(this.settingsPath, 'utf8').replace(/^﻿/, '');
        return JSON.parse(data);
      } else {
        console.log(`Settings file does not exist: ${this.settingsPath}`);
        return null;
      }
    } catch (error) {
      console.error('Error reading settings file');
      throw error;
    }
  }

  /**
   * 更新全局设置
   */
  updateSettings(newSettings) {
    try {
      this.ensureConfigDir();
      const currentSettings = this.readSettings() || {};
      const updatedSettings = { ...currentSettings, ...newSettings };

      writeJsonFileAtomic(this.settingsPath, updatedSettings);
      console.log(`Settings updated successfully in ${this.settingsPath}`);
      return true;
    } catch (error) {
      console.error('Error updating settings file');
      return false;
    }
  }

  /**
   * 更新模型设置
   */
  updateModel(modelName) {
    try {
      const currentSettings = this.readSettings() || {};

      // 确保 env 对象存在
      if (!currentSettings.env) {
        currentSettings.env = {};
      }

      // 更新环境变量中的模型设置
      currentSettings.env.ANTHROPIC_MODEL = modelName;

      // 更新顶级模型设置
      currentSettings.ANTHROPIC_MODEL = modelName;

      this.ensureConfigDir();
      writeJsonFileAtomic(this.settingsPath, currentSettings);
      console.log(`Model updated to ${modelName} in ${this.settingsPath}`);
      return true;
    } catch (error) {
      console.error('Error updating model setting');
      return false;
    }
  }

  /**
   * 获取当前模型设置
   */
  getCurrentModel() {
    const settings = this.readSettings();
    if (settings) {
      // 优先返回环境变量中的模型设置
      if (settings.env && settings.env.ANTHROPIC_MODEL) {
        return settings.env.ANTHROPIC_MODEL;
      }
      // 其次返回顶级模型设置
      return settings.ANTHROPIC_MODEL || 'unknown';
    }
    return 'unknown';
  }

  /**
   * 获取配置文件路径
   */
  getConfigPath() {
    return this.settingsPath;
  }

  /**
   * 获取所有提供商配置
   */
  getProviderConfigs() {
    return this.providerConfigs;
  }

  /**
   * 根据当前配置识别当前提供商
   */
  getCurrentProvider() {
    const settings = this.readSettings();
    if (!settings) {
      return null;
    }

    const selectedProvider = settings.agentModuleManager && settings.agentModuleManager.selectedProvider;
    if (selectedProvider && this.providerConfigs[selectedProvider]) {
      return selectedProvider;
    }

    const env = settings.env || {};
    const baseUrl = env.ANTHROPIC_BASE_URL || settings.ANTHROPIC_BASE_URL;
    if (baseUrl) {
      const matchedBaseUrlProvider = Object.keys(this.providerConfigs).find(providerId => {
        const providerBaseUrl = this.providerConfigs[providerId].env.ANTHROPIC_BASE_URL;
        return providerBaseUrl && providerBaseUrl === baseUrl;
      });
      if (matchedBaseUrlProvider) {
        return matchedBaseUrlProvider;
      }
    }

    const currentModel = env.ANTHROPIC_MODEL || settings.ANTHROPIC_MODEL;
    if (!currentModel) {
      return null;
    }

    const matchedProvider = Object.keys(this.providerConfigs).find(providerId => {
      const models = Object.values(this.providerConfigs[providerId].models || {});
      return models.includes(currentModel);
    });

    return matchedProvider || null;
  }

  /**
   * 更新提供商配置
   * @param {string} providerId - 提供商 ID
   * @param {string} [modelName] - 可选的模型名称
   * @param {string} [authToken] - 可选的 API Key / Auth Token
   * @param {string} [baseUrl] - 可选的 API Base URL
   */
  updateProvider(providerId, modelName = null, authToken = null, baseUrl = null) {
    try {
      const providerConfig = this.providerConfigs[providerId];
      if (!providerConfig) {
        console.error(`未知的提供商: ${providerId}`);
        return false;
      }

      const currentSettings = this.readSettings() || {};
      if (!currentSettings.env) {
        currentSettings.env = {};
      }

      // 更新提供商配置：只覆盖非 null 的字段，保留用户现有配置
      Object.keys(providerConfig.env).forEach(key => {
        const value = providerConfig.env[key];
        if (value !== null) {
          currentSettings.env[key] = value;
          currentSettings[key] = value;
        }
      });

      if (modelName) {
        currentSettings.env.ANTHROPIC_MODEL = modelName;
        currentSettings.ANTHROPIC_MODEL = modelName;
      }

      if (authToken) {
        currentSettings.env.ANTHROPIC_AUTH_TOKEN = authToken;
        currentSettings.ANTHROPIC_AUTH_TOKEN = authToken;
      }

      if (baseUrl) {
        currentSettings.env.ANTHROPIC_BASE_URL = baseUrl;
        currentSettings.ANTHROPIC_BASE_URL = baseUrl;
      }

      currentSettings.agentModuleManager = {
        ...(currentSettings.agentModuleManager || {}),
        selectedProvider: providerId
      };

      this.ensureConfigDir();
      writeJsonFileAtomic(this.settingsPath, currentSettings);
      console.log(`提供商已更新为 ${providerConfig.name} 在 ${this.settingsPath}`);
      return true;
    } catch (error) {
      console.error('更新提供商失败');
      return false;
    }
  }
}

module.exports = GlobalSettingsManager;
module.exports.loadProviderConfigs = loadProviderConfigs;
module.exports.getClaudeDir = getClaudeDir;
module.exports.getSettingsPath = getSettingsPath;
module.exports.getHooksPath = getHooksPath;
module.exports.getDisabledHooksPath = getDisabledHooksPath;
