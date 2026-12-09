const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage } = require('electron')
const path = require('path')
const fs = require('fs')
const { loadConfig, saveConfig, clearPairing } = require('./src/config')
const { runSystemScan, getSystemIdentity } = require('./src/scanner')
const { cleanTempJunk, cleanApprovedItems, restartWindowsPc } = require('./src/actions')
const { runDeepStorageScan } = require('./src/storageDoctor')

const SCAN_INTERVAL_MS = 60 * 1000 // Full health scan every 60 seconds
const COMMAND_POLL_MS = 5 * 1000 // Poll remote iPhone commands every 5 seconds
const START_HIDDEN = process.argv.includes('--hidden')

let mainWindow = null
let tray = null
let isQuitting = false

// Prevent duplicate background instances on Windows
const gotSingleInstanceLock = app.requestSingleInstanceLock()
if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })
}

let state = {
  config: loadConfig(),
  identity: getSystemIdentity(),
  metrics: null,
  storageReport: null,
  scanning: false,
  deepScanning: false,
  cleaning: false,
  syncStatus: 'idle',
  lastSyncError: null,
  nextScanAt: null,
  autoStartSupported: process.platform === 'win32',
  isPackaged: app.isPackaged,
  activityLog: [],
}

function applyAutoStartSetting(enabled) {
  if (process.platform !== 'win32') return
  try {
    // Only register Windows startup entry cleanly when packaged as .exe (avoids launching raw electron.exe in dev)
    if (app.isPackaged) {
      app.setLoginItemSettings({
        openAtLogin: Boolean(enabled),
        path: process.execPath,
        args: ['--hidden'],
      })
    }
  } catch (err) {
    addLog(`Could not update Windows boot auto-start: ${err.message}`, 'warn')
  }
}

function addLog(text, type = 'info') {
  state.activityLog = [
    { id: Date.now() + Math.random(), text, type, time: new Date().toISOString() },
    ...state.activityLog,
  ].slice(0, 20)
  broadcastState()
}

function broadcastState() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('agent:state-updated', state)
  }
  updateTrayTooltip()
}

function updateTrayTooltip() {
  if (!tray) return
  const score = state.metrics ? `${state.metrics.healthScore}/100` : 'Scanning...'
  const status = state.config.deviceToken ? 'Connected' : 'Not Paired'
  tray.setToolTip(`Sovira PC Doctor — Health: ${score} (${status})`)
}

function getAppIcon() {
  const pngPath = path.join(__dirname, 'build', 'icon.png')
  if (fs.existsSync(pngPath)) {
    return nativeImage.createFromPath(pngPath)
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <rect width="32" height="32" rx="8" fill="#2563EB"/>
    <path d="M16 5 L25 9 V16 C25 21.5 21.2 25.8 16 27.5 C10.8 25.8 7 21.5 7 16 V9 Z" fill="none" stroke="#FFFFFF" stroke-width="2.5"/>
    <path d="M12 16 L15 19 L20.5 13" fill="none" stroke="#34D399" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`
  return nativeImage.createFromDataURL(
    `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
  )
}

async function apiFetch(endpoint, options = {}) {
  const base = (state.config.serverUrl || 'https://www.sovira.com.ng').replace(/\/$/, '')
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  }
  if (state.config.deviceToken) {
    headers['x-device-token'] = state.config.deviceToken
  }
  const res = await fetch(`${base}${endpoint}`, { ...options, headers })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data.error || `Server error (${res.status})`)
    err.status = res.status
    throw err
  }
  return data
}

async function executeRemoteCommands(commands = []) {
  for (const cmd of commands) {
    const payload = cmd.result && typeof cmd.result === 'object' ? cmd.result : {}
    addLog(`Remote iPhone command received: ${cmd.type.replace('_', ' ')}`, 'remote')
    try {
      if (cmd.type === 'scan' && payload.mode === 'deep_storage') {
        state.deepScanning = true
        broadcastState()
        const report = await runDeepStorageScan()
        state.storageReport = report
        state.deepScanning = false
        const freshMetrics = await performScan(false)
        await apiFetch(`/api/pc-doctor/agent/commands/${cmd.id}/complete`, {
          method: 'POST',
          body: JSON.stringify({
            status: 'completed',
            message: `Deep storage scan found ${report.totalReclaimableMb} MB reclaimable (${report.duplicateFilesCount} duplicates, ${report.totalJunkMb} MB junk). Review & approve before deleting.`,
            result: {
              totalReclaimableMb: report.totalReclaimableMb,
              duplicateFilesCount: report.duplicateFilesCount,
              totalJunkMb: report.totalJunkMb,
            },
            metrics: { ...freshMetrics, storageReport: report },
          }),
        })
        addLog(`Deep scan found ${report.totalReclaimableMb} MB reclaimable (${report.duplicateFilesCount} duplicates)`, 'success')
      } else if (cmd.type === 'scan') {
        const freshMetrics = await performScan(false)
        await apiFetch(`/api/pc-doctor/agent/commands/${cmd.id}/complete`, {
          method: 'POST',
          body: JSON.stringify({
            status: 'completed',
            message: `Health scan finished: ${freshMetrics.healthScore}/100 (${freshMetrics.healthStatus})`,
            metrics: state.storageReport
              ? { ...freshMetrics, storageReport: state.storageReport }
              : freshMetrics,
          }),
        })
        addLog(`Remote scan completed: ${freshMetrics.healthScore}/100`, 'success')
      } else if (cmd.type === 'clean_junk' && payload.mode === 'approved_cleanup') {
        state.cleaning = true
        broadcastState()
        const cleanResult = await cleanApprovedItems({
          categories: payload.categories || [],
          filePaths: payload.filePaths || [],
        })
        const refreshedReport = await runDeepStorageScan()
        state.storageReport = refreshedReport
        state.cleaning = false
        const freshMetrics = await performScan(false)
        await apiFetch(`/api/pc-doctor/agent/commands/${cmd.id}/complete`, {
          method: 'POST',
          body: JSON.stringify({
            status: 'completed',
            message: cleanResult.message,
            result: cleanResult,
            metrics: { ...freshMetrics, storageReport: refreshedReport },
          }),
        })
        addLog(cleanResult.message, 'success')
      } else if (cmd.type === 'clean_junk') {
        state.cleaning = true
        broadcastState()
        const cleanResult = cleanTempJunk()
        state.cleaning = false
        const freshMetrics = await performScan(false)
        await apiFetch(`/api/pc-doctor/agent/commands/${cmd.id}/complete`, {
          method: 'POST',
          body: JSON.stringify({
            status: 'completed',
            message: cleanResult.message,
            result: cleanResult,
            metrics: state.storageReport
              ? { ...freshMetrics, storageReport: state.storageReport }
              : freshMetrics,
          }),
        })
        addLog(cleanResult.message, 'success')
      } else if (cmd.type === 'restart') {
        const restartResult = await restartWindowsPc()
        await apiFetch(`/api/pc-doctor/agent/commands/${cmd.id}/complete`, {
          method: 'POST',
          body: JSON.stringify({
            status: 'completed',
            message: restartResult.message,
            result: restartResult,
          }),
        })
        addLog(restartResult.message, 'warn')
      }
    } catch (err) {
      state.cleaning = false
      state.deepScanning = false
      broadcastState()
      addLog(`Command "${cmd.type}" failed: ${err.message}`, 'error')
      try {
        await apiFetch(`/api/pc-doctor/agent/commands/${cmd.id}/complete`, {
          method: 'POST',
          body: JSON.stringify({
            status: 'failed',
            message: err.message,
          }),
        })
      } catch {
        // ignore secondary report failure
      }
    }
  }
}

async function performScan(syncToCloud = true) {
  state.scanning = true
  broadcastState()
  try {
    const metrics = await runSystemScan()
    state.metrics = metrics
    state.nextScanAt = new Date(Date.now() + SCAN_INTERVAL_MS).toISOString()

    if (syncToCloud && state.config.deviceToken) {
      try {
        const payloadMetrics = state.storageReport
          ? { ...metrics, storageReport: state.storageReport }
          : metrics
        const resp = await apiFetch('/api/pc-doctor/agent/heartbeat', {
          method: 'POST',
          body: JSON.stringify({
            hostname: state.identity.hostname,
            osVersion: state.identity.osVersion,
            metrics: payloadMetrics,
          }),
        })
        state.syncStatus = 'connected'
        state.lastSyncError = null
        if (resp.pcName && resp.pcName !== state.config.pcName) {
          state.config = saveConfig({ pcName: resp.pcName })
        }
        if (Array.isArray(resp.commands) && resp.commands.length > 0) {
          await executeRemoteCommands(resp.commands)
        }
      } catch (err) {
        if (err.status === 401) {
          state.config = clearPairing()
          state.syncStatus = 'unpaired'
          addLog('This PC was disconnected from the dashboard. Re-pair with a new code.', 'warn')
        } else {
          state.syncStatus = 'offline'
          state.lastSyncError = err.message
        }
      }
    }
    return metrics
  } finally {
    state.scanning = false
    broadcastState()
  }
}

async function pollCommands() {
  if (!state.config.deviceToken || state.scanning || state.deepScanning || state.cleaning) return
  try {
    const resp = await apiFetch('/api/pc-doctor/agent/commands')
    state.syncStatus = 'connected'
    state.lastSyncError = null
    if (Array.isArray(resp.commands) && resp.commands.length > 0) {
      await executeRemoteCommands(resp.commands)
    }
  } catch (err) {
    if (err.status === 401) {
      state.config = clearPairing()
      state.syncStatus = 'unpaired'
      addLog('Device unpaired remotely from dashboard.', 'warn')
    } else {
      state.syncStatus = 'offline'
      state.lastSyncError = err.message
    }
    broadcastState()
  }
}

function buildTrayMenu() {
  return Menu.buildFromTemplate([
    {
      label: 'Open Sovira PC Doctor',
      click: () => {
        if (mainWindow) {
          mainWindow.show()
          mainWindow.focus()
        }
      },
    },
    {
      label: 'Scan Now',
      click: () => {
        performScan(true)
      },
    },
    {
      label: 'Clean Temp Junk',
      click: async () => {
        const res = cleanTempJunk()
        addLog(res.message, 'success')
        await performScan(true)
      },
    },
    { type: 'separator' },
    {
      label: 'Start automatically with Windows',
      type: 'checkbox',
      checked: state.config.autoStart !== false,
      click: (menuItem) => {
        state.config = saveConfig({ autoStart: menuItem.checked })
        applyAutoStartSetting(menuItem.checked)
        addLog(
          menuItem.checked
            ? 'Auto-start on Windows boot enabled'
            : 'Auto-start on Windows boot disabled',
          'info'
        )
        broadcastState()
      },
    },
    { type: 'separator' },
    {
      label: 'Quit Agent',
      click: () => {
        isQuitting = true
        app.quit()
      },
    },
  ])
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 480,
    height: 780,
    minWidth: 420,
    minHeight: 640,
    show: !START_HIDDEN,
    backgroundColor: '#070B14',
    title: 'Sovira PC Doctor',
    icon: getAppIcon(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWindow.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'))

  // Minimize to Windows system tray when closed so 60-second monitoring stays running
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault()
      mainWindow.hide()
    }
  })
}

function createSystemTray() {
  tray = new Tray(getAppIcon().resize({ width: 16, height: 16 }))
  tray.setContextMenu(buildTrayMenu())
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show()
      mainWindow.focus()
    }
  })
  updateTrayTooltip()
}

// --- IPC Handlers ---
ipcMain.handle('agent:get-state', () => state)

ipcMain.handle('agent:set-auto-start', (_event, enabled) => {
  state.config = saveConfig({ autoStart: Boolean(enabled) })
  applyAutoStartSetting(state.config.autoStart)
  if (tray) tray.setContextMenu(buildTrayMenu())
  addLog(
    state.config.autoStart
      ? 'Auto-start on Windows boot enabled'
      : 'Auto-start on Windows boot disabled',
    'info'
  )
  broadcastState()
  return state
})

ipcMain.handle('agent:update-server-url', (_event, url) => {
  const cleaned = String(url || '').trim().replace(/\/$/, '')
  state.config = saveConfig({ serverUrl: cleaned || 'https://www.sovira.com.ng' })
  broadcastState()
  return state
})

ipcMain.handle('agent:pair', async (_event, { code, serverUrl }) => {
  if (serverUrl) {
    state.config = saveConfig({ serverUrl: String(serverUrl).trim().replace(/\/$/, '') })
  }
  const resp = await apiFetch('/api/pc-doctor/agent/pair', {
    method: 'POST',
    body: JSON.stringify({
      code,
      ...state.identity,
    }),
  })
  state.config = saveConfig({
    pcId: resp.pcId,
    pcName: resp.pcName,
    ownerEmail: resp.ownerEmail,
    deviceToken: resp.deviceToken,
    pairedAt: new Date().toISOString(),
  })
  state.syncStatus = 'connected'
  state.lastSyncError = null
  addLog(`Paired with ${resp.ownerEmail || 'Sovira account'} as "${resp.pcName}"`, 'success')
  await performScan(true)
  return state
})

ipcMain.handle('agent:unpair', () => {
  state.config = clearPairing()
  state.syncStatus = 'unpaired'
  addLog('Unpaired from cloud dashboard. Remote control is now locked.', 'warn')
  broadcastState()
  return state
})

ipcMain.handle('agent:scan-now', async () => {
  addLog('Manual health scan triggered on this PC', 'info')
  await performScan(true)
  return state
})

ipcMain.handle('agent:clean-junk', async () => {
  state.cleaning = true
  broadcastState()
  const res = cleanTempJunk()
  state.cleaning = false
  addLog(res.message, 'success')
  await performScan(true)
  return { state, result: res }
})

ipcMain.handle('agent:deep-storage-scan', async () => {
  state.deepScanning = true
  broadcastState()
  addLog('Running deep scan for useless junk, caches & duplicate files...', 'info')
  try {
    const report = await runDeepStorageScan()
    state.storageReport = report
    addLog(
      `Deep scan complete: ${report.totalReclaimableMb} MB reclaimable (${report.duplicateFilesCount} duplicates found)`,
      'success'
    )
    await performScan(true)
    return state
  } finally {
    state.deepScanning = false
    broadcastState()
  }
})

ipcMain.handle('agent:clean-approved', async (_event, payload) => {
  state.cleaning = true
  broadcastState()
  try {
    const res = await cleanApprovedItems(payload || {})
    addLog(res.message, 'success')
    state.storageReport = await runDeepStorageScan()
    await performScan(true)
    return { state, result: res }
  } finally {
    state.cleaning = false
    broadcastState()
  }
})

app.whenReady().then(() => {
  // Enable Windows boot auto-start automatically when installed as .exe
  applyAutoStartSetting(state.config.autoStart !== false)
  createWindow()
  createSystemTray()

  // Initial scan on boot + 60-second background monitoring loop
  performScan(true)
  setInterval(() => performScan(true), SCAN_INTERVAL_MS)
  setInterval(() => pollCommands(), COMMAND_POLL_MS)
})

app.on('window-all-closed', () => {
  // Keep running silently in system tray on Windows
})
