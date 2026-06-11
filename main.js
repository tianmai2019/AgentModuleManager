const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const appService = require('./appService');

function createWindow() {
  // 获取屏幕尺寸
  const screenSize = screen.getPrimaryDisplay().workAreaSize;

  const win = new BrowserWindow({
    width: screenSize.width,
    height: screenSize.height,
    x: 0,
    y: 0,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  win.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// 获取所有提供商选项
ipcMain.handle('getProviderOptions', async () => appService.getProviderOptions());

// 获取当前提供商
ipcMain.handle('getCurrentProvider', async () => appService.getCurrentProvider());

// 读取当前模型设置
ipcMain.handle('getCurrentModel', async () => appService.getCurrentModel());

// 获取所有模型选项（向后兼容 - 只返回阿里百炼模型）
ipcMain.handle('getModelOptions', async () => appService.getProviderOptions().qwen.models);

// 获取 Claude hooks 状态
ipcMain.handle('getClaudeHooksStatus', async () => appService.getClaudeHooksStatus());

// 开启或关闭 Claude hooks
ipcMain.handle('setClaudeHooksEnabled', async (event, enabled) => appService.setClaudeHooksEnabled(enabled));

// 更新模型设置（向后兼容）
ipcMain.handle('updateModel', async (event, modelKey) => appService.updateModel(modelKey));

// 更新提供商和模型
ipcMain.handle('updateProvider', async (event, providerId, modelSelection = null, authToken = null, baseUrl = null) => appService.updateProvider(providerId, modelSelection, authToken, baseUrl));

// 测试供应商连接
ipcMain.handle('testProviderConnection', async (event, providerId, modelSelection = null, authToken = null, baseUrl = null) => appService.testProviderConnection(providerId, modelSelection, authToken, baseUrl));
