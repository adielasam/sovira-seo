const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, shell, net, dialog } = require('electron')
const path = require('path')
const fs = require('fs')
const localDb = require('./src/localDb')
const { loadConfig, saveConfig, clearPairing } = require('./src/config')
const { getSystemIdentity } = require('./src/scanner')
const { launchAppUninstaller, restartWindowsPc } = require('./src/actions')
const { reinstallAppViaWinget } = require('./src/recoveryAndTracking')
const {
  getHardwareDna,
  loadLocalLicenseState,
  evaluateLocalStatus,
  activateLicenseOnline,
  verifyLicenseOnline,
} = require('./src/licenseManager')
const {
  launchWinfrRecovery,
  saveCustomVaultKey,
  deleteCustomVaultKey,
  upgradeViaWinget,
} = require('./src/premiumTools')
const {
  startWifiTransferServer,
  stopWifiTransferServer,
  selectWifiInterface,
  allowWifiInWindowsFirewall,
  addSharedPcFiles,
  requestPullFromPhone,
  browsePhoneBridge,
  searchPhoneBridge,
  downloadFromPhoneBridge,
  uploadToPhoneBridge,
  getWifiTransferState,
} = require('./src/wifiTransfer')
const { runInWorker } = require('./src/workerRunner')
const { initAutoUpdater, createInitialUpdateState } = require('./src/autoUpdater')

const SCAN_INTERVAL_MS = 60 * 1000 // Local SQLite health scan every 60 seconds
const SYNC_INTERVAL_MS = 30 * 1000 // Background Supabase sync when internet is available
const COMMAND_POLL_MS = 8 * 1000 // Poll remote commands when paired + online
const START_HIDDEN = process.argv.includes('--hidden')

let mainWindow = null
let tray = null
let isQuitting = false
let syncingInProgress = false
let updaterController = null
let wasOffline = false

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
  spaceApps: null,
  deletedFiles: null,
  pcDna: null,
  location: null,
  hardwareDna: null,
  licenseState: {
    status: 'free_edition',
    monetizationActive: false,
    premiumUnlocked: true,
    code: null,
    daysLeft: null,
    message: 'Sovira PC Doctor Free Edition — All features unlocked',
  },
  cpuGuardAlert: null,
  browsers: null,
  batteryThermal: null,
  securitySmart: null,
  winfrInfo: null,
  keyVault: null,
  outdatedApps: null,
  lastBackup: null,
  wifiTransfer: getWifiTransferState(),
  autoCleanSchedule: 'off',
  toolsBusy: false,
  scanHistory: [],
  cleanLogs: [],
  activityLog: [],
  totalFreedMb: 0,
  pendingSyncCount: 0,
  lastSyncedAt: null,
  dbPath: '',
  lastCleanSummary: null,
  scanning: false,
  deepScanning: false,
  appsScanning: false,
  recoveryBusy: false,
  locating: false,
  cleaning: false,
  boosting: false,
  syncing: false,
  isOnline: true,
  syncStatus: 'local_only',
  offlineBanner: null,
  lastSyncError: null,
  nextScanAt: null,
  autoStartSupported: process.platform === 'win32',
  isPackaged: app.isPackaged,
  updateState: createInitialUpdateState(app.getVersion()),
}

function checkOnline() {
  try {
    if (net && typeof net.isOnline === 'function') {
      return Boolean(net.isOnline())
    }
  } catch {
    // ignore
  }
  return true
}

function refreshHistoryState() {
  const hist = localDb.getDashboardHistory()
  state.scanHistory = hist.scanHistory
  state.cleanLogs = hist.cleanLogs
  state.activityLog = hist.activityLog
  state.totalFreedMb = hist.totalFreedMb
  state.pendingSyncCount = hist.pendingSyncCount
  state.lastSyncedAt = hist.lastSyncedAt
  state.dbPath = hist.dbPath
}

function hydrateInitialState() {
  try {
    refreshHistoryState()
    const cachedMetrics = localDb.getCachedJson('latest_metrics')
    const cachedStorage = localDb.getCachedJson('latest_storage_report')
    const cachedApps = localDb.getCachedJson('latest_space_apps')
    const cachedDna = localDb.getCachedJson('latest_pc_dna')
    const cachedLoc = localDb.getCachedJson('latest_location')
    if (cachedMetrics) state.metrics = cachedMetrics
    if (cachedStorage) state.storageReport = cachedStorage
    if (cachedApps) state.spaceApps = cachedApps
    if (cachedDna) state.pcDna = cachedDna
    if (cachedLoc) state.location = cachedLoc
    state.autoCleanSchedule = state.config.autoCleanSchedule || 'off'
  } catch (err) {
    // non-fatal on fresh launch
    console.error('Cache hydrate warning:', err)
  }

  state.isOnline = checkOnline()
  if (!state.isOnline) {
    state.syncStatus = 'offline'
    state.offlineBanner = 'Offline — saved locally, will sync later'
  } else {
    state.syncStatus = state.config.deviceToken ? 'connected' : 'local_only'
    state.offlineBanner = null
  }
}

function applyAutoStartSetting(enabled) {
  if (process.platform !== 'win32') return
  try {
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
  try {
    localDb.addActivityLog(text, type)
    refreshHistoryState()
  } catch {
    state.activityLog = [
      { id: Date.now() + Math.random(), text, type, time: new Date().toISOString() },
      ...(state.activityLog || []),
    ].slice(0, 25)
  }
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
  const score = state.metrics ? `${state.metrics.healthScore}%` : 'Scanning...'
  const netState = !state.isOnline
    ? 'Offline — saved locally'
    : state.config.deviceToken
    ? 'Synced'
    : 'Local Mode'
  tray.setToolTip(`Sovira PC Doctor — Health: ${score} (${netState})`)
}

function getAppIcon() {
  const pngPath = path.join(__dirname, 'build', 'icon.png')
  if (fs.existsSync(pngPath)) {
    return nativeImage.createFromPath(pngPath)
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <rect width="32" height="32" rx="8" fill="#0067C0"/>
    <path d="M16 5 L25 9 V16 C25 21.5 21.2 25.8 16 27.5 C10.8 25.8 7 21.5 7 16 V9 Z" fill="none" stroke="#FFFFFF" stroke-width="2.5"/>
    <path d="M12 16 L15 19 L20.5 13" fill="none" stroke="#34D399" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`
  return nativeImage.createFromDataURL(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`)
}

async function apiFetch(endpoint, options = {}) {
  if (!checkOnline()) {
    const offlineErr = new Error('Offline — saved locally, will sync later')
    offlineErr.isOffline = true
    throw offlineErr
  }

  const base = (state.config.serverUrl || 'https://www.sovira.com.ng').replace(/\/$/, '')
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  }
  if (state.config.deviceToken) {
    headers['x-device-token'] = state.config.deviceToken
  }

  const res = await fetch(`${base}${endpoint}`, {
    ...options,
    headers,
    signal: AbortSignal.timeout(options.timeoutMs || 5000),
  })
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
    addLog(`Remote command received: ${cmd.type.replace('_', ' ')}`, 'remote')
    try {
      if (cmd.type === 'scan' && payload.mode === 'lock_and_alarm') {
        const res = await runInWorker('triggerTheftLockAndAlarm')
        const loc = await runInWorker('locatePc')
        state.location = loc
        localDb.saveCachedJson('latest_location', loc)
        await apiFetch(`/api/pc-doctor/agent/commands/${cmd.id}/complete`, {
          method: 'POST',
          body: JSON.stringify({
            status: 'completed',
            message: `${res.message} Location: ${loc.city || loc.source}`,
            result: { ...res, location: loc },
            metrics: { ...(state.metrics || {}), location: loc },
          }),
        })
        addLog('Remote Theft Lock & Alarm executed by owner.', 'warn')
      } else if (cmd.type === 'scan' && payload.mode === 'pre_exam_lab_mode') {
        const boostRes = await runBoostRamFlow('pre_exam_boost')
        const cleanRes = await runQuickCleanFlow('pre_exam_clean')
        const secRes = await runInWorker('scanSecurityAndSmart')
        state.securitySmart = secRes
        const freshMetrics = await performScan(false)
        await apiFetch(`/api/pc-doctor/agent/commands/${cmd.id}/complete`, {
          method: 'POST',
          body: JSON.stringify({
            status: 'completed',
            message: `Pre-Exam Lab Mode complete: freed ${cleanRes.result.freedMb} MB junk, RAM ${boostRes.result.ramBefore}% -> ${boostRes.result.ramAfter}%, Disk SMART: ${secRes.diskHealthStatus}.`,
            metrics: { ...freshMetrics, securitySmart: secRes },
          }),
        })
      } else if (cmd.type === 'scan' && payload.mode === 'locate_pc') {
        state.locating = true
        broadcastState()
        const loc = await runInWorker('locatePc')
        state.location = loc
        localDb.saveCachedJson('latest_location', loc)
        state.locating = false
        const freshMetrics = await performScan(false)
        await apiFetch(`/api/pc-doctor/agent/commands/${cmd.id}/complete`, {
          method: 'POST',
          body: JSON.stringify({
            status: 'completed',
            message: loc.city !== 'Unknown'
              ? `Located PC in ${loc.city}${loc.country ? ', ' + loc.country : ''} (${loc.source})`
              : `Location updated (${loc.source})`,
            result: loc,
            metrics: {
              ...freshMetrics,
              ...(state.storageReport ? { storageReport: state.storageReport } : {}),
              ...(state.pcDna ? { pcDna: state.pcDna } : {}),
              location: loc,
            },
          }),
        })
        addLog(`Remote Find My PC pinged: ${loc.city || loc.source}`, 'remote')
      } else if (cmd.type === 'scan' && payload.mode === 'deep_storage') {
        state.deepScanning = true
        broadcastState()
        const report = await runInWorker('runDeepStorageScan')
        state.storageReport = report
        localDb.saveCachedJson('latest_storage_report', report)
        state.deepScanning = false
        const freshMetrics = await performScan(false)
        await apiFetch(`/api/pc-doctor/agent/commands/${cmd.id}/complete`, {
          method: 'POST',
          body: JSON.stringify({
            status: 'completed',
            message: `Deep scan found ${report.totalReclaimableMb} MB reclaimable (${report.duplicateFilesCount} duplicates).`,
            result: {
              totalReclaimableMb: report.totalReclaimableMb,
              duplicateFilesCount: report.duplicateFilesCount,
              totalJunkMb: report.totalJunkMb,
            },
            metrics: { ...freshMetrics, storageReport: report },
          }),
        })
        addLog(`Deep scan found ${report.totalReclaimableMb} MB reclaimable`, 'success')
      } else if (cmd.type === 'scan') {
        const freshMetrics = await performScan(false)
        await apiFetch(`/api/pc-doctor/agent/commands/${cmd.id}/complete`, {
          method: 'POST',
          body: JSON.stringify({
            status: 'completed',
            message: `Health scan finished: ${freshMetrics.healthScore}/100 (${freshMetrics.healthStatus})`,
            metrics: state.storageReport ? { ...freshMetrics, storageReport: state.storageReport } : freshMetrics,
          }),
        })
      } else if (cmd.type === 'clean_junk' && payload.mode === 'approved_cleanup') {
        const { result, metrics } = await runApprovedCleanupFlow(payload, 'remote_deep_clean')
        await apiFetch(`/api/pc-doctor/agent/commands/${cmd.id}/complete`, {
          method: 'POST',
          body: JSON.stringify({
            status: 'completed',
            message: result.message,
            result,
            metrics: state.storageReport ? { ...metrics, storageReport: state.storageReport } : metrics,
          }),
        })
      } else if (cmd.type === 'clean_junk') {
        const { result, metrics } = await runQuickCleanFlow('remote_clean_junk')
        await apiFetch(`/api/pc-doctor/agent/commands/${cmd.id}/complete`, {
          method: 'POST',
          body: JSON.stringify({
            status: 'completed',
            message: result.message,
            result,
            metrics: state.storageReport ? { ...metrics, storageReport: state.storageReport } : metrics,
          }),
        })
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
          body: JSON.stringify({ status: 'failed', message: err.message }),
        })
      } catch {
        // offline or non-fatal
      }
    }
  }
}

async function syncPendingToCloud() {
  if (syncingInProgress) return state
  syncingInProgress = true

  try {
    const online = checkOnline()
    state.isOnline = online
    const cameBackOnline = wasOffline && online
    wasOffline = !online

    if (cameBackOnline && updaterController) {
      const lastMs = state.updateState?.lastCheckedAt
        ? new Date(state.updateState.lastCheckedAt).getTime()
        : 0
      if (Date.now() - lastMs > 30 * 60 * 1000) {
        void updaterController.checkForUpdates(false)
      }
    }

    if (!online) {
      state.syncStatus = 'offline'
      state.offlineBanner = 'Offline — saved locally, will sync later'
      refreshHistoryState()
      broadcastState()
      return state
    }

    if (!state.config.deviceToken) {
      state.syncStatus = 'local_only'
      state.offlineBanner = null
      refreshHistoryState()
      broadcastState()
      return state
    }

    state.syncing = true
    broadcastState()

    const unsynced = localDb.getUnsyncedRecords(20)
    const hist = localDb.getDashboardHistory()

    const payloadMetrics = {
      ...(state.metrics || {}),
      ...(state.storageReport ? { storageReport: state.storageReport } : {}),
      ...(state.pcDna ? { pcDna: state.pcDna } : {}),
      ...(state.location ? { location: state.location } : {}),
      ...(state.batteryThermal ? { batteryThermal: state.batteryThermal } : {}),
      ...(state.securitySmart ? { securitySmart: state.securitySmart } : {}),
      wifiTransfer: state.wifiTransfer,
      offlineSync: {
        totalFreedMb: hist.totalFreedMb,
        spaceAppsCount: state.spaceApps?.apps?.length || 0,
        recentScans: unsynced.scans,
        recentCleanLogs: unsynced.cleanLogs,
      },
    }

    const resp = await apiFetch('/api/pc-doctor/agent/heartbeat', {
      method: 'POST',
      body: JSON.stringify({
        hostname: state.identity.hostname,
        osVersion: state.identity.osVersion,
        metrics: payloadMetrics,
      }),
    })

    localDb.markRecordsSynced(
      unsynced.scans.map((s) => s.id),
      unsynced.cleanLogs.map((c) => c.id)
    )

    state.isOnline = true
    state.syncStatus = 'connected'
    state.offlineBanner = null
    state.lastSyncError = null
    const cfgPatch = {}
    if (resp.pcName && resp.pcName !== state.config.pcName) {
      cfgPatch.pcName = resp.pcName
    }
    const ownerIsProForever =
      String(state.config.ownerEmail || '').trim().toLowerCase() === 'adielasam2015@gmail.com'
    if (resp.accountPlan && typeof resp.accountPlan === 'object') {
      cfgPatch.planTier = resp.accountPlan.tier || (ownerIsProForever ? 'pro_lifetime' : 'pro')
      cfgPatch.planLabel = resp.accountPlan.label || (ownerIsProForever ? 'Pro Forever' : 'Sovira PC Doctor')
      cfgPatch.isLifetimePro = Boolean(resp.accountPlan.isLifetime || ownerIsProForever)
    } else if (ownerIsProForever && !state.config.isLifetimePro) {
      cfgPatch.planTier = 'pro_lifetime'
      cfgPatch.planLabel = 'Pro Forever'
      cfgPatch.isLifetimePro = true
    }
    if (Object.keys(cfgPatch).length > 0) {
      state.config = saveConfig(cfgPatch)
    }
    refreshHistoryState()

    if (Array.isArray(resp.commands) && resp.commands.length > 0) {
      await executeRemoteCommands(resp.commands)
    }
  } catch (err) {
    if (err.status === 401) {
      state.config = clearPairing()
      state.syncStatus = 'unpaired'
      state.offlineBanner = null
      addLog('This PC was unpaired remotely. Local mode remains active.', 'warn')
    } else {
      state.isOnline = checkOnline()
      state.syncStatus = 'offline'
      state.lastSyncError = err.message
      state.offlineBanner = 'Offline — saved locally, will sync later'
    }
  } finally {
    syncingInProgress = false
    state.syncing = false
    refreshHistoryState()
    broadcastState()
  }

  return state
}

let highLoadSinceMs = null

async function performScan(triggerBackgroundSync = true) {
  state.scanning = true
  state.isOnline = checkOnline()
  if (!state.isOnline) {
    state.syncStatus = 'offline'
    state.offlineBanner = 'Offline — saved locally, will sync later'
  }
  broadcastState()

  try {
    const metrics = await runInWorker('runSystemScan', [state.storageReport])
    state.metrics = metrics
    state.nextScanAt = new Date(Date.now() + SCAN_INTERVAL_MS).toISOString()

    // CPU & RAM Guard: alert if CPU > 85% OR RAM > 85% continuously for 2+ minutes
    const overloaded = metrics.cpuUsagePercent >= 85 || metrics.ramUsagePercent >= 85
    if (overloaded) {
      if (!highLoadSinceMs) highLoadSinceMs = Date.now()
      const elapsedSec = Math.floor((Date.now() - highLoadSinceMs) / 1000)
      if (elapsedSec >= 120) {
        const topHog = (metrics.topProcesses || [])[0]
        state.cpuGuardAlert = {
          triggeredAt: new Date().toISOString(),
          durationMin: Math.max(2, Math.floor(elapsedSec / 60)),
          cpuPercent: metrics.cpuUsagePercent,
          ramPercent: metrics.ramUsagePercent,
          topHogName: topHog ? topHog.name : 'Heavy Background App',
          topHogMb: topHog ? topHog.memoryMb : 0,
        }
      }
    } else {
      highLoadSinceMs = null
      state.cpuGuardAlert = null
    }

    // Save startup defaults snapshot once so user can always restore startup items
    if (Array.isArray(metrics.startupItems) && metrics.startupItems.length > 0 && !state.config.startupBackup) {
      state.config = saveConfig({
        startupBackup: metrics.startupItems.map((it) => ({ name: it.name, enabled: it.enabled })),
      })
    }

    // Always write to local storage first (100% offline-first)
    localDb.saveScanResult(metrics)
    refreshHistoryState()
    broadcastState()

    if (triggerBackgroundSync) {
      void syncPendingToCloud()
    }
    return metrics
  } finally {
    state.scanning = false
    broadcastState()
  }
}

async function runQuickCleanFlow(mode = 'clean_junk') {
  state.cleaning = true
  broadcastState()
  const healthBefore = state.metrics ? state.metrics.healthScore : null
  try {
    const cleanRes = await runInWorker('cleanTempJunk')
    if (state.storageReport) {
      state.storageReport = await runInWorker('runDeepStorageScan')
      localDb.saveCachedJson('latest_storage_report', state.storageReport)
    }
    const freshMetrics = await performScan(false)
    const healthAfter = freshMetrics.healthScore

    localDb.saveCleanLog({
      mode,
      freedMb: cleanRes.freedMb,
      removedFiles: cleanRes.removedFiles,
      skippedFiles: cleanRes.skippedFiles,
      healthBefore,
      healthAfter,
      summary: cleanRes.message,
      details: cleanRes,
    })

    state.lastCleanSummary = {
      mode,
      freedMb: cleanRes.freedMb,
      removedFiles: cleanRes.removedFiles,
      skippedFiles: cleanRes.skippedFiles,
      healthBefore,
      healthAfter,
      message: cleanRes.message,
      at: new Date().toISOString(),
    }

    addLog(
      `${cleanRes.message} Health: ${healthBefore ?? '--'}% -> ${healthAfter}%`,
      'success'
    )
    void syncPendingToCloud()
    return { result: cleanRes, metrics: freshMetrics }
  } finally {
    state.cleaning = false
    refreshHistoryState()
    broadcastState()
  }
}

async function runBoostRamFlow(mode = 'boost_ram') {
  state.boosting = true
  broadcastState()
  const healthBefore = state.metrics ? state.metrics.healthScore : null
  try {
    const boostRes = await runInWorker('boostSystemMemory')
    const freshMetrics = await performScan(false)
    const healthAfter = freshMetrics.healthScore

    localDb.saveCleanLog({
      mode,
      freedMb: boostRes.freedRamMb,
      removedFiles: boostRes.trimmedCount,
      skippedFiles: 0,
      healthBefore,
      healthAfter,
      summary: boostRes.message,
      details: boostRes,
    })

    state.lastCleanSummary = {
      mode,
      kind: 'boost_ram',
      freedMb: boostRes.freedRamMb,
      removedFiles: boostRes.trimmedCount,
      skippedFiles: 0,
      healthBefore,
      healthAfter,
      message: boostRes.message,
      at: new Date().toISOString(),
    }

    addLog(
      `${boostRes.message} Health: ${healthBefore ?? '--'}% -> ${healthAfter}%`,
      'success'
    )
    void syncPendingToCloud()
    return { result: boostRes, metrics: freshMetrics }
  } finally {
    state.boosting = false
    refreshHistoryState()
    broadcastState()
  }
}

async function runApprovedCleanupFlow(payload, mode = 'deep_clean') {
  state.cleaning = true
  broadcastState()
  const healthBefore = state.metrics ? state.metrics.healthScore : null
  try {
    const cleanRes = await runInWorker('cleanApprovedItems', [payload || {}])
    state.storageReport = await runInWorker('runDeepStorageScan')
    localDb.saveCachedJson('latest_storage_report', state.storageReport)
    const freshMetrics = await performScan(false)
    const healthAfter = freshMetrics.healthScore

    localDb.saveCleanLog({
      mode,
      freedMb: cleanRes.freedMb,
      removedFiles: cleanRes.removedFiles,
      skippedFiles: cleanRes.skippedFiles,
      healthBefore,
      healthAfter,
      summary: cleanRes.message,
      details: cleanRes,
    })

    state.lastCleanSummary = {
      mode,
      freedMb: cleanRes.freedMb,
      removedFiles: cleanRes.removedFiles,
      skippedFiles: cleanRes.skippedFiles,
      healthBefore,
      healthAfter,
      message: cleanRes.message,
      at: new Date().toISOString(),
    }

    addLog(
      `${cleanRes.message} Health: ${healthBefore ?? '--'}% -> ${healthAfter}%`,
      'success'
    )
    void syncPendingToCloud()
    return { result: cleanRes, metrics: freshMetrics }
  } finally {
    state.cleaning = false
    refreshHistoryState()
    broadcastState()
  }
}

async function runBoostRamFlow(mode = 'boost_ram') {
  state.boosting = true
  broadcastState()
  const healthBefore = state.metrics ? state.metrics.healthScore : null
  try {
    const boostRes = await runInWorker('boostSystemMemory')
    const freshMetrics = await performScan(false)
    const healthAfter = freshMetrics.healthScore

    localDb.saveCleanLog({
      mode,
      freedMb: boostRes.freedRamMb,
      removedFiles: boostRes.trimmedCount,
      skippedFiles: 0,
      healthBefore,
      healthAfter,
      summary: boostRes.message,
      details: boostRes,
    })

    state.lastCleanSummary = {
      mode,
      kind: 'boost_ram',
      freedMb: boostRes.freedRamMb,
      removedFiles: boostRes.trimmedCount,
      skippedFiles: 0,
      healthBefore,
      healthAfter,
      message: boostRes.message,
      at: new Date().toISOString(),
    }

    addLog(
      `${boostRes.message} Health: ${healthBefore ?? '--'}% -> ${healthAfter}%`,
      'success'
    )
    void syncPendingToCloud()
    return { result: boostRes, metrics: freshMetrics }
  } finally {
    state.boosting = false
    refreshHistoryState()
    broadcastState()
  }
}

async function pollCommands() {
  if (!state.config.deviceToken || !checkOnline()) return
  if (state.scanning || state.deepScanning || state.cleaning || syncingInProgress) return
  try {
    const resp = await apiFetch('/api/pc-doctor/agent/commands')
    state.isOnline = true
    state.syncStatus = 'connected'
    state.offlineBanner = null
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
      const ownerIsProForever =
    String(state.config.ownerEmail || '').trim().toLowerCase() === 'adielasam2015@gmail.com'
  if (ownerIsProForever && !state.config.isLifetimePro) {
    state.config = saveConfig({
      planTier: 'pro_lifetime',
      planLabel: 'Pro Forever',
      isLifetimePro: true,
    })
  }

  state.isOnline = checkOnline()
      state.syncStatus = 'offline'
      state.offlineBanner = 'Offline — saved locally, will sync later'
      state.lastSyncError = err.message
    }
    broadcastState()
  }
}

function buildTrayMenu() {
  const updateReady = state.updateState?.status === 'downloaded'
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
      label: 'Scan PC Health Now',
      click: () => {
        void performScan(true)
      },
    },
    {
      label: 'Clean Junk Permanently',
      click: () => {
        void runQuickCleanFlow('tray_clean_junk')
      },
    },
    {
      label: 'Boost RAM Now',
      click: () => {
        void runBoostRamFlow('tray_boost_ram')
      },
    },
    ...(updateReady
      ? [
          {
            label: `Restart & Install Update (v${state.updateState.availableVersion || 'new'})`,
            click: () => {
              if (updaterController) updaterController.quitAndInstall()
            },
          },
        ]
      : [
          {
            label: 'Check for Updates',
            click: () => {
              if (updaterController) void updaterController.checkForUpdates(true)
            },
          },
        ]),
    { type: 'separator' },
    {
      label: 'Start automatically with Windows',
      type: 'checkbox',
      checked: state.config.autoStart !== false,
      click: (menuItem) => {
        state.config = saveConfig({ autoStart: menuItem.checked })
        applyAutoStartSetting(menuItem.checked)
        addLog(
          menuItem.checked ? 'Auto-start on Windows boot enabled' : 'Auto-start on Windows boot disabled',
          'info'
        )
        broadcastState()
      },
    },
    { type: 'separator' },
    {
      label: 'Quit Sovira PC Doctor',
      click: () => {
        isQuitting = true
        app.quit()
      },
    },
  ])
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1040,
    height: 720,
    minWidth: 840,
    minHeight: 580,
    show: false,
    backgroundColor: '#f3f6fb',
    title: 'Sovira PC Doctor',
    icon: getAppIcon(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  // Show only once HTML/CSS has painted — eliminates the blank white screen on launch
  mainWindow.once('ready-to-show', () => {
    if (!START_HIDDEN && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show()
      mainWindow.focus()
    }
  })

  mainWindow.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'))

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

// --- IPC Handlers (all 100% functional offline) ---
ipcMain.handle('agent:get-state', () => state)

ipcMain.handle('agent:set-auto-start', (_event, enabled) => {
  state.config = saveConfig({ autoStart: Boolean(enabled) })
  applyAutoStartSetting(state.config.autoStart)
  if (tray) tray.setContextMenu(buildTrayMenu())
  addLog(
    state.config.autoStart ? 'Auto-start on Windows boot enabled' : 'Auto-start on Windows boot disabled',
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
    body: JSON.stringify({ code, ...state.identity }),
    timeoutMs: 8000,
  })
  const ownerIsProForever =
    Boolean(resp.accountPlan?.isLifetime) ||
    String(resp.ownerEmail || '').trim().toLowerCase() === 'adielasam2015@gmail.com'
  state.config = saveConfig({
    pcId: resp.pcId,
    pcName: resp.pcName,
    ownerEmail: resp.ownerEmail,
    deviceToken: resp.deviceToken,
    pairedAt: new Date().toISOString(),
    planTier: resp.accountPlan?.tier || (ownerIsProForever ? 'pro_lifetime' : 'pro'),
    planLabel: resp.accountPlan?.label || (ownerIsProForever ? 'Pro Forever' : 'Sovira PC Doctor'),
    isLifetimePro: ownerIsProForever,
  })
  state.syncStatus = 'connected'
  state.offlineBanner = null
  state.lastSyncError = null
  addLog(`Paired with ${resp.ownerEmail || 'Sovira account'} as "${resp.pcName}"`, 'success')
  await syncPendingToCloud()
  return state
})

ipcMain.handle('agent:unpair', () => {
  state.config = clearPairing()
  state.syncStatus = 'local_only'
  state.lastSyncError = null
  addLog('Unpaired from Sovira Cloud. Local offline protection remains active.', 'warn')
  broadcastState()
  return state
})

ipcMain.handle('agent:scan-now', async () => {
  addLog('Manual PC health scan completed locally', 'info')
  await performScan(true)
  return state
})

ipcMain.handle('agent:clean-junk', async () => {
  const { result } = await runQuickCleanFlow('clean_junk')
  return { state, result }
})

ipcMain.handle('agent:deep-storage-scan', async () => {
  state.deepScanning = true
  broadcastState()
  addLog('Running deep scan for junk, caches & duplicate files...', 'info')
  try {
    const report = await runInWorker('runDeepStorageScan')
    state.storageReport = report
    localDb.saveCachedJson('latest_storage_report', report)
    addLog(
      `Deep scan found ${report.totalReclaimableMb} MB reclaimable (${report.duplicateFilesCount} duplicates)`,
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
  const { result } = await runApprovedCleanupFlow(payload, 'deep_clean')
  return { state, result }
})

ipcMain.handle('agent:scan-apps', async () => {
  state.appsScanning = true
  broadcastState()
  addLog('Scanning space-consuming Windows apps & AppData folders...', 'info')
  try {
    const report = await runInWorker('scanSpaceConsumingApps')
    state.spaceApps = report
    localDb.saveCachedJson('latest_space_apps', report)
    addLog(`Detected ${report.apps.length} space-consuming apps (${report.totalMeasuredMb} MB tracked)`, 'success')
    void syncPendingToCloud()
    return state
  } finally {
    state.appsScanning = false
    broadcastState()
  }
})

ipcMain.handle('agent:clean-app-cache', async (_event, { appDataPath, appName }) => {
  state.cleaning = true
  broadcastState()
  const healthBefore = state.metrics ? state.metrics.healthScore : null
  try {
    const res = await runInWorker('cleanSingleAppCache', [appDataPath, appName])
    state.spaceApps = await runInWorker('scanSpaceConsumingApps')
    localDb.saveCachedJson('latest_space_apps', state.spaceApps)
    const freshMetrics = await performScan(false)
    const healthAfter = freshMetrics.healthScore

    localDb.saveCleanLog({
      mode: 'app_cache_clean',
      freedMb: res.freedMb,
      removedFiles: res.removedFiles,
      skippedFiles: res.skippedFiles,
      healthBefore,
      healthAfter,
      summary: res.message,
      details: res,
    })

    state.lastCleanSummary = {
      mode: 'app_cache_clean',
      freedMb: res.freedMb,
      removedFiles: res.removedFiles,
      skippedFiles: res.skippedFiles,
      healthBefore,
      healthAfter,
      message: res.message,
      at: new Date().toISOString(),
    }

    addLog(res.message, 'success')
    void syncPendingToCloud()
    return { state, result: res }
  } finally {
    state.cleaning = false
    refreshHistoryState()
    broadcastState()
  }
})

ipcMain.handle('agent:boost-ram', async () => {
  const { result } = await runBoostRamFlow('boost_ram')
  return { state, result }
})

ipcMain.handle('agent:end-process', async (_event, { processName, pid }) => {
  const res = await runInWorker('endUserProcess', [processName, pid])
  addLog(res.message, 'success')
  await performScan(true)
  return { state, result: res }
})

ipcMain.handle('agent:toggle-startup-app', async (_event, { name, enabled }) => {
  const res = await runInWorker('setStartupAppEnabled', [name, Boolean(enabled)])
  addLog(res.message, 'info')
  await performScan(true)
  return { state, result: res }
})

ipcMain.handle('agent:scan-deleted-files', async () => {
  state.recoveryBusy = true
  broadcastState()
  try {
    const report = await runInWorker('scanDeletedFiles')
    state.deletedFiles = report
    addLog(`Found ${report.totalCount} recoverable deleted items (${report.totalMb} MB)`, 'info')
    return state
  } finally {
    state.recoveryBusy = false
    broadcastState()
  }
})

ipcMain.handle('agent:restore-deleted-file', async (_event, payload) => {
  state.recoveryBusy = true
  broadcastState()
  try {
    const res = await runInWorker('restoreDeletedFile', [payload])
    state.deletedFiles = await runInWorker('scanDeletedFiles')
    addLog(res.message, 'success')
    return { state, result: res }
  } finally {
    state.recoveryBusy = false
    broadcastState()
  }
})

ipcMain.handle('agent:capture-pc-dna', async () => {
  state.recoveryBusy = true
  broadcastState()
  try {
    const dna = await runInWorker('capturePcDnaAndApps')
    state.pcDna = dna
    localDb.saveCachedJson('latest_pc_dna', dna)
    addLog(`Backed up PC Hardware DNA & ${dna.appsCount} installed apps to Sovira Cloud`, 'success')
    void syncPendingToCloud()
    return state
  } finally {
    state.recoveryBusy = false
    broadcastState()
  }
})

ipcMain.handle('agent:reinstall-app', async (_event, appName) => {
  const res = reinstallAppViaWinget(appName)
  addLog(res.message, 'info')
  return res
})

ipcMain.handle('agent:locate-pc', async () => {
  state.locating = true
  broadcastState()
  try {
    const loc = await runInWorker('locatePc')
    state.location = loc
    localDb.saveCachedJson('latest_location', loc)
    addLog(`PC Location updated: ${loc.city}${loc.country ? ', ' + loc.country : ''} (${loc.source})`, 'success')
    void syncPendingToCloud()
    return state
  } finally {
    state.locating = false
    broadcastState()
  }
})

ipcMain.handle('agent:open-external', async (_event, url) => {
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
    await shell.openExternal(url)
    return true
  }
  return false
})

// --- v1.4.0 Licensing & Anti-Tamper IPC ---
function ensurePremiumUnlocked() {
  if (!state.licenseState?.premiumUnlocked) {
    throw new Error('Your 14-day free trial has ended. Activate Sovira PC Doctor (₦4,000 one-time) to continue using premium tools.')
  }
}

ipcMain.handle('agent:activate-license', async (_event, code) => {
  if (!state.hardwareDna) {
    state.hardwareDna = await getHardwareDna()
  }
  const res = await activateLicenseOnline({
    serverUrl: state.config.serverUrl,
    code,
    hardwareDna: state.hardwareDna,
  })
  state.licenseState = res.licenseState
  addLog(res.message, 'success')
  broadcastState()
  return { state, ...res }
})

ipcMain.handle('agent:verify-license', async () => {
  if (!state.hardwareDna) {
    state.hardwareDna = await getHardwareDna()
  }
  state.licenseState = await verifyLicenseOnline({
    serverUrl: state.config.serverUrl,
    hardwareDna: state.hardwareDna,
  })
  broadcastState()
  return state
})

// --- v1.4.0 Premium Tools IPC ---
ipcMain.handle('agent:restore-startup-defaults', async () => {
  ensurePremiumUnlocked()
  const backup = state.config.startupBackup || []
  for (const item of backup) {
    await runInWorker('setStartupAppEnabled', [item.name, Boolean(item.enabled)])
  }
  addLog(`Restored ${backup.length} Windows startup programs to saved defaults.`, 'success')
  await performScan(true)
  return state
})

ipcMain.handle('agent:scan-browsers', async () => {
  state.toolsBusy = true
  broadcastState()
  try {
    state.browsers = await runInWorker('scanBrowsers')
    return state
  } finally {
    state.toolsBusy = false
    broadcastState()
  }
})

ipcMain.handle('agent:restart-browser', async (_event, payload) => {
  ensurePremiumUnlocked()
  state.toolsBusy = true
  broadcastState()
  try {
    const res = await runInWorker('restartBrowserCleanly', [payload])
    state.browsers = await runInWorker('scanBrowsers')
    addLog(res.message, 'success')
    await performScan(true)
    return { state, result: res }
  } finally {
    state.toolsBusy = false
    broadcastState()
  }
})

ipcMain.handle('agent:scan-battery-thermal', async () => {
  state.toolsBusy = true
  broadcastState()
  try {
    state.batteryThermal = await runInWorker('scanBatteryAndThermal')
    void syncPendingToCloud()
    return state
  } finally {
    state.toolsBusy = false
    broadcastState()
  }
})

ipcMain.handle('agent:scan-security-smart', async () => {
  state.toolsBusy = true
  broadcastState()
  try {
    state.securitySmart = await runInWorker('scanSecurityAndSmart')
    void syncPendingToCloud()
    return state
  } finally {
    state.toolsBusy = false
    broadcastState()
  }
})

ipcMain.handle('agent:scan-outdated-apps', async () => {
  state.toolsBusy = true
  broadcastState()
  try {
    state.outdatedApps = await runInWorker('scanOutdatedApps')
    addLog(`Found ${state.outdatedApps.apps.length} outdated app(s) ready for 1-click update.`, 'info')
    return state
  } finally {
    state.toolsBusy = false
    broadcastState()
  }
})

ipcMain.handle('agent:upgrade-app', async (_event, packageId) => {
  ensurePremiumUnlocked()
  const res = upgradeViaWinget(packageId)
  addLog(res.message, 'success')
  return res
})

ipcMain.handle('agent:pre-exam-mode', async () => {
  ensurePremiumUnlocked()
  state.toolsBusy = true
  broadcastState()
  try {
    const boostRes = await runBoostRamFlow('pre_exam_boost')
    const cleanRes = await runQuickCleanFlow('pre_exam_clean')
    state.securitySmart = await runInWorker('scanSecurityAndSmart')
    state.batteryThermal = await runInWorker('scanBatteryAndThermal')
    addLog(
      `Pre-Exam Lab Mode complete: freed ${cleanRes.result.freedMb} MB, RAM ${boostRes.result.ramBefore}% -> ${boostRes.result.ramAfter}%.`,
      'success'
    )
    return state
  } finally {
    state.toolsBusy = false
    broadcastState()
  }
})

ipcMain.handle('agent:set-auto-clean-schedule', (_event, schedule) => {
  const valid = ['off', 'daily', 'weekly_friday'].includes(schedule) ? schedule : 'off'
  state.config = saveConfig({ autoCleanSchedule: valid })
  state.autoCleanSchedule = valid
  addLog(`Scheduled Auto-Clean set to: ${valid.replace('_', ' ')}`, 'info')
  broadcastState()
  return state
})

ipcMain.handle('agent:launch-winfr', async (_event, payload) => {
  ensurePremiumUnlocked()
  const res = launchWinfrRecovery(payload || {})
  addLog(res.message, 'info')
  return res
})

ipcMain.handle('agent:emergency-backup', async (_event, payload) => {
  ensurePremiumUnlocked()
  state.recoveryBusy = true
  broadcastState()
  try {
    const res = await runInWorker('runEmergencyBackup', [payload || {}])
    state.lastBackup = res
    addLog(res.message, 'success')
    return { state, result: res }
  } finally {
    state.recoveryBusy = false
    broadcastState()
  }
})

ipcMain.handle('agent:save-vault-key', async (_event, payload) => {
  ensurePremiumUnlocked()
  if (!state.hardwareDna) state.hardwareDna = await getHardwareDna()
  const savedKeys = saveCustomVaultKey({
    localDnaHash: state.hardwareDna.localDnaHash,
    ...payload,
  })
  state.keyVault = { ...(state.keyVault || {}), savedKeys }
  addLog(`Saved encrypted licence key for "${payload.softwareName}" to Hardware DNA Vault.`, 'success')
  broadcastState()
  return state
})

ipcMain.handle('agent:delete-vault-key', async (_event, id) => {
  if (!state.hardwareDna) state.hardwareDna = await getHardwareDna()
  const savedKeys = deleteCustomVaultKey({
    localDnaHash: state.hardwareDna.localDnaHash,
    id,
  })
  state.keyVault = { ...(state.keyVault || {}), savedKeys }
  broadcastState()
  return state
})

ipcMain.handle('agent:lock-alarm', async () => {
  ensurePremiumUnlocked()
  const res = await runInWorker('triggerTheftLockAndAlarm')
  addLog(res.message, 'warn')
  return res
})

ipcMain.handle('agent:wifi-start', async () => {
  ensurePremiumUnlocked()
  state.wifiTransfer = await startWifiTransferServer((next) => {
    state.wifiTransfer = next
    broadcastState()
  })
  addLog(`Phone <-> PC Wi-Fi Transfer started at ${state.wifiTransfer.url} (PIN: ${state.wifiTransfer.pin})`, 'success')
  void syncPendingToCloud()
  broadcastState()
  return state
})

ipcMain.handle('agent:wifi-stop', () => {
  state.wifiTransfer = stopWifiTransferServer((next) => {
    state.wifiTransfer = next
  })
  addLog('Phone <-> PC Wi-Fi Transfer stopped.', 'info')
  void syncPendingToCloud()
  broadcastState()
  return state
})

ipcMain.handle('agent:wifi-select-ip', async (_event, ipAddress) => {
  state.wifiTransfer = await selectWifiInterface(ipAddress, (next) => {
    state.wifiTransfer = next
    broadcastState()
  })
  broadcastState()
  return state
})

ipcMain.handle('agent:wifi-allow-firewall', async () => {
  const res = await allowWifiInWindowsFirewall()
  addLog(res.message, res.ok ? 'success' : 'warn')
  return res
})

ipcMain.handle('agent:wifi-pull-file', (_event, fileId) => {
  state.wifiTransfer = requestPullFromPhone(fileId, (next) => {
    state.wifiTransfer = next
    broadcastState()
  })
  addLog('Requested file transfer from connected phone over Wi-Fi.', 'info')
  broadcastState()
  return state
})

ipcMain.handle('agent:phone-bridge-browse', async (_event, relPath) => {
  return await browsePhoneBridge(relPath || '')
})

ipcMain.handle('agent:phone-bridge-search', async (_event, payload) => {
  return await searchPhoneBridge(payload?.query || '', payload?.path || '')
})

ipcMain.handle('agent:phone-bridge-download', async (_event, payload) => {
  const res = await downloadFromPhoneBridge(payload?.relativePath || '', payload?.name || '', (next) => {
    state.wifiTransfer = next
    broadcastState()
  })
  addLog(`Downloaded "${res.name}" (${res.sizeMb} MB) from phone over Wi-Fi.`, 'success')
  broadcastState()
  return res
})

ipcMain.handle('agent:phone-bridge-upload', async (_event, targetPhoneDir) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: `Send PC Files Into Phone Folder (${targetPhoneDir || 'Download'})`,
    properties: ['openFile', 'multiSelections'],
  })
  if (result.canceled || result.filePaths.length === 0) {
    return { ok: false, canceled: true }
  }
  const uploaded = []
  for (const fp of result.filePaths) {
    const r = await uploadToPhoneBridge(fp, targetPhoneDir || 'Download', (next) => {
      state.wifiTransfer = next
      broadcastState()
    })
    uploaded.push(r.name)
  }
  addLog(`Uploaded ${uploaded.length} PC file(s) directly to phone folder "${targetPhoneDir || 'Download'}".`, 'success')
  broadcastState()
  return { ok: true, uploaded }
})

ipcMain.handle('agent:wifi-pick-files', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select PC Files to Send to Your Phone over Wi-Fi',
    properties: ['openFile', 'multiSelections'],
  })
  if (!result.canceled && result.filePaths.length > 0) {
    state.wifiTransfer = addSharedPcFiles(result.filePaths, (next) => {
      state.wifiTransfer = next
      broadcastState()
    })

    // If Sovira Phone Link is connected, push files DIRECTLY into Phone Download folder right away!
    if (state.wifiTransfer?.phoneBridge?.connected) {
      let pushed = 0
      for (const fp of result.filePaths) {
        try {
          await uploadToPhoneBridge(fp, 'Download', (next) => {
            state.wifiTransfer = next
            broadcastState()
          })
          pushed++
        } catch (err) {
          addLog(`Direct push to phone failed for ${path.basename(fp)}: ${err.message}`, 'warn')
        }
      }
      if (pushed > 0) {
        addLog(`Sent ${pushed} file(s) directly to your phone's Download folder!`, 'success')
      }
    } else {
      addLog(`Shared ${result.filePaths.length} file(s) for Phone Wi-Fi download.`, 'info')
    }
  }
  broadcastState()
  return state
})

ipcMain.handle('agent:open-path', async (_event, folderPath) => {
  if (!folderPath || typeof folderPath !== 'string') return false
  const resolved = path.resolve(folderPath)
  if (!fs.existsSync(resolved)) return false
  await shell.openPath(resolved)
  return true
})

ipcMain.handle('agent:uninstall-app', async (_event, uninstallString) => {
  const res = await launchAppUninstaller(uninstallString)
  if (!res.launched && process.platform === 'win32') {
    await shell.openExternal('ms-settings:appsfeatures')
  }
  addLog('Opened app uninstaller in Windows.', 'info')
  return res
})

ipcMain.handle('agent:sync-now', async () => {
  await syncPendingToCloud()
  return state
})

ipcMain.handle('agent:check-for-updates', async () => {
  if (updaterController) {
    await updaterController.checkForUpdates(true)
  }
  return state
})

ipcMain.handle('agent:install-update', () => {
  if (updaterController) {
    return updaterController.quitAndInstall()
  }
  return false
})

app.whenReady().then(async () => {
  hydrateInitialState()
  applyAutoStartSetting(state.config.autoStart !== false)
  createWindow()
  createSystemTray()

  updaterController = initAutoUpdater({
    app,
    net,
    onUpdate: (nextUpdateState) => {
      state.updateState = nextUpdateState
      if (tray) tray.setContextMenu(buildTrayMenu())
      broadcastState()
    },
    onLog: (msg, level) => addLog(msg, level),
    onBeforeQuitForInstall: () => {
      isQuitting = true
      localDb.closeDb()
    },
  })
  updaterController.startSchedule()

  // Let the dashboard finish painting immediately from SQLite cache, then run scans in worker threads
  setTimeout(() => {
    void performScan(true).catch(() => {})
  }, 600)

  setTimeout(() => {
    void runInWorker('scanSpaceConsumingApps')
      .then((apps) => {
        state.spaceApps = apps
        localDb.saveCachedJson('latest_space_apps', apps)
        broadcastState()
      })
      .catch(() => {})
  }, 2200)

  // Silently verify Hardware-Locked Licence + capture PC DNA, Location, Browsers, Battery, SMART & Vault
  setTimeout(async () => {
    try {
      state.hardwareDna = await getHardwareDna()
      const localRec = loadLocalLicenseState(state.hardwareDna.localDnaHash)
      state.licenseState = evaluateLocalStatus(localRec)
      broadcastState()

      state.licenseState = await verifyLicenseOnline({
        serverUrl: state.config.serverUrl,
        hardwareDna: state.hardwareDna,
      })
      broadcastState()

      state.keyVault = await runInWorker('readWindowsKeyAndVault', [state.hardwareDna.localDnaHash])
      state.winfrInfo = await runInWorker('checkWinfrStatus')
      broadcastState()
    } catch {
      // keep running gracefully
    }
  }, 1500)

  setTimeout(() => {
    void runInWorker('scanBrowsers').then((b) => { state.browsers = b; broadcastState() }).catch(() => {})
    void runInWorker('scanBatteryAndThermal').then((bt) => { state.batteryThermal = bt; broadcastState() }).catch(() => {})
    void runInWorker('scanSecurityAndSmart').then((ss) => { state.securitySmart = ss; broadcastState() }).catch(() => {})
    void runInWorker('capturePcDnaAndApps')
      .then((dna) => {
        state.pcDna = dna
        localDb.saveCachedJson('latest_pc_dna', dna)
        broadcastState()
      })
      .catch(() => {})
    void runInWorker('locatePc')
      .then((loc) => {
        state.location = loc
        localDb.saveCachedJson('latest_location', loc)
        broadcastState()
        void syncPendingToCloud()
      })
      .catch(() => {})
  }, 4200)

  // Periodic online licence verification (every 6 hours) + Scheduled Auto-Clean check (every hour)
  setInterval(async () => {
    if (!state.hardwareDna) state.hardwareDna = await getHardwareDna()
    state.licenseState = await verifyLicenseOnline({
      serverUrl: state.config.serverUrl,
      hardwareDna: state.hardwareDna,
    })
    broadcastState()
  }, 6 * 60 * 60 * 1000)

  setInterval(() => {
    const sched = state.config.autoCleanSchedule || 'off'
    if (sched === 'off' || !state.licenseState?.premiumUnlocked || state.cleaning) return
    const now = new Date()
    const lastMs = state.config.lastAutoCleanAt ? new Date(state.config.lastAutoCleanAt).getTime() : 0
    const hoursSince = (Date.now() - lastMs) / (60 * 60 * 1000)
    const dueDaily = sched === 'daily' && hoursSince >= 23
    const dueFriday = sched === 'weekly_friday' && now.getDay() === 5 && now.getHours() >= 18 && hoursSince >= 24
    if (dueDaily || dueFriday) {
      state.config = saveConfig({ lastAutoCleanAt: new Date().toISOString() })
      void runQuickCleanFlow('scheduled_auto_clean')
    }
  }, 60 * 60 * 1000)

  setInterval(() => void performScan(true), SCAN_INTERVAL_MS)
  setInterval(() => void syncPendingToCloud(), SYNC_INTERVAL_MS)
  setInterval(() => void pollCommands(), COMMAND_POLL_MS)
})

app.on('before-quit', () => {
  localDb.closeDb()
})

app.on('window-all-closed', () => {
  // Keep running silently in Windows system tray
})
