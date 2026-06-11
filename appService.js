const dns = require('dns');
const fs = require('fs');
const https = require('https');
const net = require('net');
const GlobalSettingsManager = require('./GlobalSettingsManager');

const settingsManager = new GlobalSettingsManager();

function getProviderOptions() {
  const configs = settingsManager.getProviderConfigs();
  return Object.keys(configs).reduce((result, id) => ({
    ...result,
    [id]: {
      name: configs[id].name,
      baseUrl: configs[id].env.ANTHROPIC_BASE_URL,
      baseUrlOptions: configs[id].baseUrlOptions || {},
      models: configs[id].models
    }
  }), {});
}

function getCurrentProvider() {
  return settingsManager.getCurrentProvider();
}

function getCurrentModel() {
  return settingsManager.getCurrentModel();
}

function getClaudeHooksStatus() {
  const hooksPath = GlobalSettingsManager.getHooksPath();
  const disabledHooksPath = GlobalSettingsManager.getDisabledHooksPath();
  const hooksExists = fs.existsSync(hooksPath);
  const disabledHooksExists = fs.existsSync(disabledHooksPath);

  if (hooksExists && disabledHooksExists) {
    return {
      status: 'conflict',
      enabled: null,
      message: '同时存在 hooks 和 hooks.disabled，请手动检查目录'
    };
  }

  if (hooksExists) {
    return {
      status: 'enabled',
      enabled: true,
      message: 'Claude hooks 已开启'
    };
  }

  if (disabledHooksExists) {
    return {
      status: 'disabled',
      enabled: false,
      message: 'Claude hooks 已关闭'
    };
  }

  return {
    status: 'missing',
    enabled: null,
    message: '未找到 hooks 目录'
  };
}

function getClaudeHooksStatusSafe() {
  try {
    return getClaudeHooksStatus();
  } catch (error) {
    console.error('Error reading Claude hooks status:', error);
    return {
      status: 'error',
      enabled: null,
      message: `读取 hooks 状态失败: ${error.message}`
    };
  }
}

function isDirectoryPath(targetPath) {
  try {
    const stat = fs.lstatSync(targetPath);
    return stat.isDirectory() && !stat.isSymbolicLink();
  } catch {
    return false;
  }
}

function setClaudeHooksEnabled(enabled) {
  if (typeof enabled !== 'boolean') {
    return {
      success: false,
      message: 'enabled 必须是布尔值',
      status: getClaudeHooksStatusSafe()
    };
  }

  try {
    const hooksPath = GlobalSettingsManager.getHooksPath();
    const disabledHooksPath = GlobalSettingsManager.getDisabledHooksPath();
    const currentStatus = getClaudeHooksStatus();

    if (currentStatus.status === 'conflict') {
      return { success: false, message: currentStatus.message, status: currentStatus };
    }

    if (enabled && currentStatus.status === 'enabled') {
      return { success: true, message: 'Claude hooks 已经是开启状态', status: currentStatus };
    }

    if (!enabled && currentStatus.status === 'disabled') {
      return { success: true, message: 'Claude hooks 已经是关闭状态', status: currentStatus };
    }

    if (enabled) {
      if (!isDirectoryPath(disabledHooksPath)) {
        return { success: false, message: '未找到 hooks.disabled 目录，无法开启 Claude hooks', status: currentStatus };
      }
      if (fs.existsSync(hooksPath)) {
        return { success: false, message: 'hooks 目录已存在，无法开启 Claude hooks', status: currentStatus };
      }
      fs.renameSync(disabledHooksPath, hooksPath);
    } else {
      if (!isDirectoryPath(hooksPath)) {
        return { success: false, message: '未找到 hooks 目录，无法关闭 Claude hooks', status: currentStatus };
      }
      if (fs.existsSync(disabledHooksPath)) {
        return { success: false, message: 'hooks.disabled 目录已存在，无法关闭 Claude hooks', status: currentStatus };
      }
      fs.renameSync(hooksPath, disabledHooksPath);
    }

    const nextStatus = getClaudeHooksStatus();
    return {
      success: true,
      message: enabled ? 'Claude hooks 已开启' : 'Claude hooks 已关闭',
      status: nextStatus
    };
  } catch (error) {
    console.error('Error updating Claude hooks status:', error);
    return { success: false, message: '更新 hooks 状态失败', status: getClaudeHooksStatusSafe() };
  }
}

const MAX_CUSTOM_MODEL_LENGTH = 256;
const MAX_AUTH_TOKEN_LENGTH = 4096;
const MAX_BASE_URL_LENGTH = 2048;
const CUSTOM_MODEL_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,255}$/;

function parseModelSelection(providerConfig, modelSelection) {
  const modelKeys = Object.keys(providerConfig.models);

  if (modelSelection === null || modelSelection === undefined || modelSelection === '') {
    const defaultModelKey = modelKeys[0] || null;
    return {
      success: true,
      modelName: defaultModelKey ? providerConfig.models[defaultModelKey] : null
    };
  }

  if (typeof modelSelection === 'string') {
    const modelName = providerConfig.models[modelSelection];
    if (!modelName) {
      return { success: false, message: `未知的模型选项: ${modelSelection}` };
    }
    return { success: true, modelName };
  }

  if (typeof modelSelection !== 'object' || Array.isArray(modelSelection)) {
    return { success: false, message: '模型选项格式无效' };
  }

  if (modelSelection.type === 'preset') {
    if (typeof modelSelection.modelKey !== 'string' || modelSelection.modelKey.length === 0) {
      return { success: false, message: '请选择有效的预设模型' };
    }

    const modelName = providerConfig.models[modelSelection.modelKey];
    if (!modelName) {
      return { success: false, message: `未知的模型选项: ${modelSelection.modelKey}` };
    }
    return { success: true, modelName };
  }

  if (modelSelection.type === 'custom') {
    if (typeof modelSelection.modelName !== 'string') {
      return { success: false, message: '自定义模型名称必须是字符串' };
    }

    const modelName = modelSelection.modelName.trim();
    if (!modelName) {
      return { success: false, message: '自定义模型名称不能为空' };
    }

    if (modelName.length > MAX_CUSTOM_MODEL_LENGTH) {
      return { success: false, message: `自定义模型名称不能超过 ${MAX_CUSTOM_MODEL_LENGTH} 个字符` };
    }

    if (!CUSTOM_MODEL_PATTERN.test(modelName)) {
      return { success: false, message: '自定义模型名称只能包含字母、数字、点、下划线、斜杠和连字符，并且必须以字母或数字开头' };
    }

    return { success: true, modelName };
  }

  return { success: false, message: '模型选项类型必须是 preset 或 custom' };
}

function updateModel(modelKey) {
  try {
    const configs = settingsManager.getProviderConfigs();
    const currentProvider = settingsManager.getCurrentProvider();
    const providerConfig = configs[currentProvider] || Object.values(configs)[0];
    const newModel = providerConfig && providerConfig.models[modelKey];
    if (!newModel) {
      return { success: false, message: `未知的模型选项: ${modelKey}` };
    }

    const success = settingsManager.updateModel(newModel);
    if (success) {
      return { success: true, message: `模型已更新为: ${newModel}` };
    }
    return { success: false, message: '更新模型失败' };
  } catch (error) {
    console.error('Error updating config:', error);
    return { success: false, message: `更新失败: ${error.message}` };
  }
}

function getProviderWarning(providerId) {
  const configs = settingsManager.getProviderConfigs();
  const providerConfig = configs[providerId];
  if (!providerConfig || providerConfig.env.ANTHROPIC_BASE_URL) {
    return '';
  }

  const settings = settingsManager.readSettings() || {};
  const baseUrl = settings.env?.ANTHROPIC_BASE_URL || settings.ANTHROPIC_BASE_URL;
  const mismatchedProvider = Object.keys(configs).find(id => {
    const providerBaseUrl = configs[id].env.ANTHROPIC_BASE_URL;
    return id !== providerId && providerBaseUrl && providerBaseUrl === baseUrl;
  });

  if (mismatchedProvider) {
    return `。注意：当前 ANTHROPIC_BASE_URL 仍是 ${configs[mismatchedProvider].name} 地址，请确认已配置 ${providerConfig.name} 的 Claude/Anthropic 兼容网关`;
  }

  return '';
}

function parseAuthToken(authToken) {
  if (authToken === null || authToken === undefined) {
    return { success: true, authToken: null };
  }

  if (typeof authToken !== 'string') {
    return { success: false, message: 'API Key 必须是字符串' };
  }

  const trimmedToken = authToken.trim();
  if (!trimmedToken) {
    return { success: true, authToken: null };
  }

  if (trimmedToken.length > MAX_AUTH_TOKEN_LENGTH) {
    return { success: false, message: `API Key 不能超过 ${MAX_AUTH_TOKEN_LENGTH} 个字符` };
  }

  if (/\s/.test(trimmedToken)) {
    return { success: false, message: 'API Key 不能包含空白字符' };
  }

  return { success: true, authToken: trimmedToken };
}

function parseBaseUrl(baseUrl) {
  if (baseUrl === null || baseUrl === undefined) {
    return { success: true, baseUrl: null };
  }

  if (typeof baseUrl !== 'string') {
    return { success: false, message: 'API Base URL 必须是字符串' };
  }

  const trimmedBaseUrl = baseUrl.trim();
  if (!trimmedBaseUrl) {
    return { success: true, baseUrl: null };
  }

  if (trimmedBaseUrl.length > MAX_BASE_URL_LENGTH) {
    return { success: false, message: `API Base URL 不能超过 ${MAX_BASE_URL_LENGTH} 个字符` };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(trimmedBaseUrl);
  } catch {
    return { success: false, message: 'API Base URL 格式无效' };
  }

  if (parsedUrl.protocol !== 'https:') {
    return { success: false, message: 'API Base URL 必须使用 https://' };
  }

  return { success: true, baseUrl: trimmedBaseUrl };
}

function isPrivateIp(address) {
  if (net.isIPv4(address)) {
    const parts = address.split('.').map(Number);
    return parts[0] === 10
      || parts[0] === 127
      || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31)
      || (parts[0] === 192 && parts[1] === 168)
      || (parts[0] === 169 && parts[1] === 254)
      || parts[0] === 0;
  }

  if (net.isIPv6(address)) {
    const normalizedAddress = address.toLowerCase();
    return normalizedAddress === '::1'
      || normalizedAddress.startsWith('fc')
      || normalizedAddress.startsWith('fd')
      || normalizedAddress.startsWith('fe80:');
  }

  return false;
}

function assertPublicHttpsUrl(url) {
  if (url.protocol !== 'https:') {
    throw new Error('仅允许测试 https:// API 地址');
  }

  if (url.username || url.password) {
    throw new Error('API Base URL 不能包含用户名或密码');
  }

  const directAddress = net.isIP(url.hostname) ? url.hostname : null;
  if (directAddress && isPrivateIp(directAddress)) {
    throw new Error('不允许测试本机或内网地址');
  }
}

function lookupPublicAddress(hostname) {
  return new Promise((resolve, reject) => {
    dns.lookup(hostname, { all: true }, (error, addresses) => {
      if (error) {
        reject(error);
        return;
      }

      if (addresses.some(entry => isPrivateIp(entry.address))) {
        reject(new Error('不允许测试解析到本机或内网的地址'));
        return;
      }

      resolve();
    });
  });
}

function extractBodyError(body) {
  if (!body || typeof body !== 'object') {
    return null;
  }

  // OpenAI / DashScope / 火山 / 大部分兼容接口: { error: { message: "..." } }
  if (body.error) {
    const errorObj = body.error;
    if (typeof errorObj === 'string') {
      return errorObj;
    }
    if (typeof errorObj === 'object') {
      return errorObj.message || errorObj.code || errorObj.type || JSON.stringify(errorObj);
    }
  }

  // 智谱 / 部分国产接口: { code: "...", message: "..." }
  if (typeof body.code === 'string' && body.code !== '200' && body.code !== '0' && body.code !== '') {
    return body.message || `错误码: ${body.code}`;
  }
  if (typeof body.code === 'number' && body.code !== 200 && body.code !== 0) {
    return body.message || `错误码: ${body.code}`;
  }

  // 部分接口: { msg: "...", status: "error" }
  if (body.status === 'error' && body.msg) {
    return body.msg;
  }

  return null;
}

async function requestJson(url, options) {
  assertPublicHttpsUrl(url);
  await lookupPublicAddress(url.hostname);
  const body = options.body || '';

  return new Promise((resolve, reject) => {
    const req = https.request({
      method: options.method,
      hostname: url.hostname,
      port: url.port,
      path: `${url.pathname}${url.search}`,
      headers: {
        ...options.headers,
        'Content-Length': Buffer.byteLength(body)
      },
      timeout: 15000
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const rawBody = Buffer.concat(chunks).toString('utf8');
        let parsedBody = null;
        try {
          parsedBody = JSON.parse(rawBody);
        } catch {
          parsedBody = null;
        }
        resolve({ statusCode: res.statusCode, body: parsedBody, rawBody });
      });
    });

    req.on('timeout', () => {
      req.destroy(new Error('连接超时'));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function buildConnectionTestRequest(baseUrl, authToken, modelName) {
  const endpoint = new URL(baseUrl);
  const normalizedPath = endpoint.pathname.endsWith('/') ? endpoint.pathname.slice(0, -1) : endpoint.pathname;

  if (normalizedPath.endsWith('/v1')) {
    endpoint.pathname = `${normalizedPath}/chat/completions`;
    return {
      url: endpoint,
      body: JSON.stringify({
        model: modelName,
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 1
      }),
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      }
    };
  }

  endpoint.pathname = `${normalizedPath}/v1/messages`;
  return {
    url: endpoint,
    body: JSON.stringify({
      model: modelName,
      messages: [{ role: 'user', content: 'ping' }],
      max_tokens: 1
    }),
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': authToken,
      'anthropic-version': '2023-06-01'
    }
  };
}

async function testProviderConnection(providerId, modelSelection = null, authToken = null, baseUrl = null) {
  try {
    if (typeof providerId !== 'string' || providerId.length === 0) {
      return { success: false, message: '请选择有效的提供商' };
    }

    const configs = settingsManager.getProviderConfigs();
    const providerConfig = configs[providerId];
    if (!providerConfig) {
      return { success: false, message: `未知的提供商: ${providerId}` };
    }

    const parsedSelection = parseModelSelection(providerConfig, modelSelection);
    if (!parsedSelection.success) {
      return parsedSelection;
    }

    const parsedAuthToken = parseAuthToken(authToken);
    if (!parsedAuthToken.success) {
      return parsedAuthToken;
    }

    if (!parsedAuthToken.authToken) {
      return { success: false, message: '请先输入 API Key / Auth Token 再测试连接' };
    }

    const parsedBaseUrl = parseBaseUrl(baseUrl || providerConfig.env.ANTHROPIC_BASE_URL);
    if (!parsedBaseUrl.success) {
      return parsedBaseUrl;
    }

    if (!parsedBaseUrl.baseUrl) {
      return { success: false, message: '请先输入 API Base URL 再测试连接' };
    }

    const request = buildConnectionTestRequest(parsedBaseUrl.baseUrl, parsedAuthToken.authToken, parsedSelection.modelName);
    const response = await requestJson(request.url, {
      method: 'POST',
      headers: request.headers,
      body: request.body
    });

    if (response.statusCode >= 200 && response.statusCode < 300) {
      const bodyError = extractBodyError(response.body);
      if (bodyError) {
        return { success: false, message: bodyError };
      }
      return { success: true, message: '连接成功' };
    }

    const bodyDetail = extractBodyError(response.body);
    return {
      success: false,
      message: bodyDetail
        ? `连接失败：HTTP ${response.statusCode} - ${bodyDetail}`
        : `连接失败：HTTP ${response.statusCode}`
    };
  } catch (error) {
    return { success: false, message: `连接失败：${error.message}` };
  }
}

function updateProvider(providerId, modelSelection = null, authToken = null, baseUrl = null) {
  try {
    if (typeof providerId !== 'string' || providerId.length === 0) {
      return { success: false, message: '请选择有效的提供商' };
    }

    const configs = settingsManager.getProviderConfigs();
    const providerConfig = configs[providerId];
    if (!providerConfig) {
      return { success: false, message: `未知的提供商: ${providerId}` };
    }

    const parsedSelection = parseModelSelection(providerConfig, modelSelection);
    if (!parsedSelection.success) {
      return parsedSelection;
    }

    const parsedAuthToken = parseAuthToken(authToken);
    if (!parsedAuthToken.success) {
      return parsedAuthToken;
    }

    const parsedBaseUrl = parseBaseUrl(baseUrl);
    if (!parsedBaseUrl.success) {
      return parsedBaseUrl;
    }

    const success = settingsManager.updateProvider(providerId, parsedSelection.modelName, parsedAuthToken.authToken, parsedBaseUrl.baseUrl);
    if (success) {
      const finalModel = parsedSelection.modelName || settingsManager.getCurrentModel();
      const warning = getProviderWarning(providerId);
      return { success: true, message: `提供商已更新为: ${providerConfig.name}，模型: ${finalModel}${warning}`, model: finalModel };
    }
    return { success: false, message: '更新提供商失败' };
  } catch (error) {
    console.error('Error updating provider:', error);
    return { success: false, message: `更新失败: ${error.message}` };
  }
}

module.exports = {
  getProviderOptions,
  getCurrentProvider,
  getCurrentModel,
  getClaudeHooksStatus: getClaudeHooksStatusSafe,
  setClaudeHooksEnabled,
  updateModel,
  updateProvider,
  testProviderConnection
};
