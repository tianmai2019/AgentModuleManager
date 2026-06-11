#!/usr/bin/env node

const GlobalSettingsManager = require('./GlobalSettingsManager');
const appService = require('./appService');

// 创建设置管理器实例
const settingsManager = new GlobalSettingsManager();

// 获取命令行参数
const args = process.argv.slice(2);

// 如果没有参数，显示帮助信息
if (args.length === 0) {
  console.log('Claude Code 全局设置管理工具');
  console.log('');
  console.log('用法:');
  console.log('  node cli.js getModel                    - 显示当前模型设置');
  console.log('  node cli.js setModel <modelName>       - 设置新的模型');
  console.log('  node cli.js getProvider                - 显示当前提供商');
  console.log('  node cli.js setProvider <providerId> [modelName] - 设置提供商');
  console.log('  node cli.js listProviders              - 列出所有可用提供商');
  console.log('  node cli.js getSettings                - 显示完整的设置');
  console.log('  node cli.js getConfigPath              - 显示配置文件路径');
  console.log('');
  console.log('示例:');
  console.log('  node cli.js getModel');
  console.log('  node cli.js setModel qwen3-coder-plus');
  console.log('  node cli.js setProvider volcengine');
  console.log('  node cli.js setProvider qwen "深度架构/反思"');
  console.log('  node cli.js listProviders');
  return;
}

// 解析命令
const command = args[0];

switch(command) {
  case 'getModel':
    const currentModel = settingsManager.getCurrentModel();
    console.log(`当前模型设置: ${currentModel}`);
    break;

  case 'setModel':
    if (args.length < 2) {
      console.log('错误: 请提供要设置的模型名称');
      console.log('用法: node cli.js setModel <modelName>');
      break;
    }

    const newModel = args.slice(1).join(' '); // 支持带空格的模型名
    const success = settingsManager.updateModel(newModel);
    if (success) {
      console.log(`✓ 模型已成功更新为: ${newModel}`);
    } else {
      console.log('✗ 模型更新失败');
    }
    break;

  case 'getSettings':
    const settings = settingsManager.readSettings();
    if (settings) {
      console.log('当前设置:');
      console.log(JSON.stringify(settings, null, 2));
    } else {
      console.log('无法读取设置或设置文件不存在');
    }
    break;

  case 'getConfigPath':
    console.log(`配置文件路径: ${settingsManager.getConfigPath()}`);
    break;

  case 'getProvider':
    const currentProvider = settingsManager.getCurrentProvider();
    const providerConfigs = settingsManager.getProviderConfigs();
    if (currentProvider && providerConfigs[currentProvider]) {
      console.log(`当前提供商: ${providerConfigs[currentProvider].name} (${currentProvider})`);
    } else {
      console.log('当前提供商: 未识别');
    }
    break;

  case 'setProvider':
    if (args.length < 2) {
      console.log('错误: 请提供提供商 ID');
      console.log('用法: node cli.js setProvider <providerId> [modelName]');
      console.log('可用提供商: volcengine, qwen');
      break;
    }

    const providerId = args[1];
    const modelNameArg = args.length > 2 ? args.slice(2).join(' ') : null;
    const providerConfig = settingsManager.getProviderConfigs()[providerId];

    if (!providerConfig) {
      console.log(`错误: 未知的提供商 ID: ${providerId}`);
      console.log('可用提供商: volcengine, qwen');
      break;
    }

    const result = appService.updateProvider(providerId, modelNameArg);
    if (result.success) {
      console.log(`✓ 提供商已成功更新为: ${providerConfig.name}`);
      console.log(`✓ 模型: ${result.model}`);
    } else {
      console.log(`✗ ${result.message}`);
    }
    break;

  case 'listProviders':
    const allProviders = settingsManager.getProviderConfigs();
    console.log('可用提供商:');
    console.log('');
    Object.keys(allProviders).forEach(id => {
      const p = allProviders[id];
      console.log(`${p.name} (${id}):`);
      Object.keys(p.models).forEach(modelName => {
        console.log(`  - ${modelName}: ${p.models[modelName]}`);
      });
      console.log('');
    });
    break;

  default:
    console.log(`未知命令: ${command}`);
    console.log('可用命令: getModel, setModel, getProvider, setProvider, listProviders, getSettings, getConfigPath');
    break;
}