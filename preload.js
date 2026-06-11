const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('claudeModelSwitcher', {
  getProviderOptions: () => ipcRenderer.invoke('getProviderOptions'),
  getCurrentProvider: () => ipcRenderer.invoke('getCurrentProvider'),
  getCurrentModel: () => ipcRenderer.invoke('getCurrentModel'),
  getClaudeHooksStatus: () => ipcRenderer.invoke('getClaudeHooksStatus'),
  updateProvider: (providerId, modelSelection, authToken, baseUrl) => ipcRenderer.invoke('updateProvider', providerId, modelSelection, authToken, baseUrl),
  testProviderConnection: (providerId, modelSelection, authToken, baseUrl) => ipcRenderer.invoke('testProviderConnection', providerId, modelSelection, authToken, baseUrl),
  setClaudeHooksEnabled: (enabled) => ipcRenderer.invoke('setClaudeHooksEnabled', enabled)
});
