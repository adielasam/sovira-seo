const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('soviraAgent', {
  getState: () => ipcRenderer.invoke('agent:get-state'),
  pair: (payload) => ipcRenderer.invoke('agent:pair', payload),
  unpair: () => ipcRenderer.invoke('agent:unpair'),
  scanNow: () => ipcRenderer.invoke('agent:scan-now'),
  cleanJunk: () => ipcRenderer.invoke('agent:clean-junk'),
  deepStorageScan: () => ipcRenderer.invoke('agent:deep-storage-scan'),
  cleanApproved: (payload) => ipcRenderer.invoke('agent:clean-approved', payload),
  setAutoStart: (enabled) => ipcRenderer.invoke('agent:set-auto-start', enabled),
  updateServerUrl: (url) => ipcRenderer.invoke('agent:update-server-url', url),
  onStateUpdate: (callback) => {
    const listener = (_event, state) => callback(state)
    ipcRenderer.on('agent:state-updated', listener)
    return () => ipcRenderer.removeListener('agent:state-updated', listener)
  },
})
