const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('soviraAgent', {
  getState: () => ipcRenderer.invoke('agent:get-state'),
  pair: (payload) => ipcRenderer.invoke('agent:pair', payload),
  unpair: () => ipcRenderer.invoke('agent:unpair'),
  scanNow: () => ipcRenderer.invoke('agent:scan-now'),
  cleanJunk: () => ipcRenderer.invoke('agent:clean-junk'),
  deepStorageScan: () => ipcRenderer.invoke('agent:deep-storage-scan'),
  cleanApproved: (payload) => ipcRenderer.invoke('agent:clean-approved', payload),
  scanApps: () => ipcRenderer.invoke('agent:scan-apps'),
  cleanAppCache: (payload) => ipcRenderer.invoke('agent:clean-app-cache', payload),
  boostRam: () => ipcRenderer.invoke('agent:boost-ram'),
  endProcess: (payload) => ipcRenderer.invoke('agent:end-process', payload),
  toggleStartupApp: (payload) => ipcRenderer.invoke('agent:toggle-startup-app', payload),
  scanDeletedFiles: () => ipcRenderer.invoke('agent:scan-deleted-files'),
  restoreDeletedFile: (payload) => ipcRenderer.invoke('agent:restore-deleted-file', payload),
  capturePcDna: () => ipcRenderer.invoke('agent:capture-pc-dna'),
  reinstallApp: (appName) => ipcRenderer.invoke('agent:reinstall-app', appName),
  locatePc: () => ipcRenderer.invoke('agent:locate-pc'),
  openExternalUrl: (url) => ipcRenderer.invoke('agent:open-external', url),
  openPath: (folderPath) => ipcRenderer.invoke('agent:open-path', folderPath),
  uninstallApp: (uninstallString) => ipcRenderer.invoke('agent:uninstall-app', uninstallString),
  syncNow: () => ipcRenderer.invoke('agent:sync-now'),
  checkForUpdates: () => ipcRenderer.invoke('agent:check-for-updates'),
  installUpdate: () => ipcRenderer.invoke('agent:install-update'),
  setAutoStart: (enabled) => ipcRenderer.invoke('agent:set-auto-start', enabled),
  updateServerUrl: (url) => ipcRenderer.invoke('agent:update-server-url', url),
  onStateUpdate: (callback) => {
    const listener = (_event, state) => callback(state)
    ipcRenderer.on('agent:state-updated', listener)
    return () => ipcRenderer.removeListener('agent:state-updated', listener)
  },
})
