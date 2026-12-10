function createInitialUpdateState(currentVersion) {
  return {
    status: 'idle',
    currentVersion: currentVersion || '1.1.0',
    availableVersion: null,
    downloadPercent: 0,
    lastCheckedAt: null,
    message: 'Automatic updates enabled',
  }
}

function isNetworkError(err) {
  const msg = String(err?.message || err || '').toLowerCase()
  return (
    msg.includes('enotfound') ||
    msg.includes('econn') ||
    msg.includes('err_internet_disconnected') ||
    msg.includes('err_name_not_resolved') ||
    msg.includes('net::') ||
    msg.includes('timed out') ||
    msg.includes('timeout')
  )
}

function initAutoUpdater({ app, net, onUpdate, onLog, onBeforeQuitForInstall }) {
  let state = createInitialUpdateState(typeof app?.getVersion === 'function' ? app.getVersion() : '1.1.0')
  let updater = null
  let initialized = false

  function emit(patch = {}) {
    state = { ...state, ...patch }
    if (typeof onUpdate === 'function') {
      onUpdate({ ...state })
    }
  }

  function log(msg, level = 'info') {
    if (typeof onLog === 'function') {
      onLog(msg, level)
    }
  }

  function ensureInitialized() {
    if (initialized) return updater
    initialized = true
    try {
      const mod = require('electron-updater')
      updater = mod.autoUpdater
    } catch (err) {
      emit({
        status: 'error',
        message: `Auto-updater unavailable: ${err?.message || 'load failed'}`,
      })
      return null
    }

    updater.autoDownload = true
    updater.autoInstallOnAppQuit = true
    updater.allowPrerelease = false

    updater.on('checking-for-update', () => {
      emit({
        status: 'checking',
        lastCheckedAt: new Date().toISOString(),
        message: 'Checking for Sovira PC Doctor updates...',
      })
    })

    updater.on('update-available', (info) => {
      const ver = info?.version || null
      emit({
        status: 'available',
        availableVersion: ver,
        downloadPercent: 0,
        lastCheckedAt: new Date().toISOString(),
        message: ver
          ? `Update v${ver} found — downloading automatically in background...`
          : 'New update found — downloading automatically...',
      })
      log(`New update v${ver || 'latest'} detected; downloading automatically in background.`, 'info')
    })

    updater.on('download-progress', (progress) => {
      const pct = Math.max(0, Math.min(100, Math.round(Number(progress?.percent || 0))))
      emit({
        status: 'downloading',
        downloadPercent: pct,
        message: `Downloading update${state.availableVersion ? ` v${state.availableVersion}` : ''}: ${pct}%`,
      })
    })

    updater.on('update-downloaded', (info) => {
      const ver = info?.version || state.availableVersion || 'latest'
      emit({
        status: 'downloaded',
        availableVersion: ver,
        downloadPercent: 100,
        lastCheckedAt: new Date().toISOString(),
        message: `Update v${ver} ready — will install automatically on restart or click Restart & Install.`,
      })
      log(`Update v${ver} downloaded and verified cleanly. Ready to install.`, 'success')
    })

    updater.on('update-not-available', () => {
      emit({
        status: 'up_to_date',
        availableVersion: null,
        downloadPercent: 0,
        lastCheckedAt: new Date().toISOString(),
        message: `You are running the latest version (v${state.currentVersion}).`,
      })
    })

    updater.on('error', (err) => {
      if (isNetworkError(err) || (net && typeof net.isOnline === 'function' && !net.isOnline())) {
        emit({
          status: 'offline',
          message: 'Offline — will check for updates automatically when back online',
        })
        return
      }
      const msg = String(err?.message || 'Update check could not complete').split('\n')[0].slice(0, 180)
      emit({
        status: 'error',
        lastCheckedAt: new Date().toISOString(),
        message: `Update check skipped: ${msg}`,
      })
    })

    return updater
  }

  async function checkForUpdates(manual = false) {
    if (!app?.isPackaged) {
      emit({
        status: 'dev_mode',
        lastCheckedAt: new Date().toISOString(),
        message: 'Automatic updates are active in the installed Windows app (.exe).',
      })
      return { ok: true, state: { ...state } }
    }

    const online = net && typeof net.isOnline === 'function' ? Boolean(net.isOnline()) : true
    if (!online) {
      emit({
        status: 'offline',
        message: 'Offline — will check for updates automatically when back online',
      })
      return { ok: false, offline: true, state: { ...state } }
    }

    if (state.status === 'checking' || state.status === 'downloading') {
      return { ok: true, busy: true, state: { ...state } }
    }

    if (state.status === 'downloaded') {
      return { ok: true, state: { ...state } }
    }

    const inst = ensureInitialized()
    if (!inst) {
      return { ok: false, state: { ...state } }
    }

    try {
      emit({
        status: 'checking',
        lastCheckedAt: new Date().toISOString(),
        message: 'Checking GitHub Releases for updates...',
      })
      await inst.checkForUpdates()
      if (manual && state.status === 'up_to_date') {
        log(`Checked for updates: v${state.currentVersion} is up to date.`, 'info')
      }
      return { ok: true, state: { ...state } }
    } catch (err) {
      if (isNetworkError(err)) {
        emit({
          status: 'offline',
          message: 'Offline — will check for updates automatically when back online',
        })
      } else {
        emit({
          status: 'error',
          lastCheckedAt: new Date().toISOString(),
          message: `Update check skipped: ${String(err?.message || 'error').slice(0, 140)}`,
        })
      }
      return { ok: false, state: { ...state } }
    }
  }

  function quitAndInstall() {
    if (!app?.isPackaged) return false
    const inst = ensureInitialized()
    if (!inst) return false
    if (typeof onBeforeQuitForInstall === 'function') {
      onBeforeQuitForInstall()
    }
    inst.quitAndInstall(false, true)
    return true
  }

  function startSchedule() {
    if (!app?.isPackaged) return
    ensureInitialized()
    setTimeout(() => void checkForUpdates(false), 15 * 1000)
    setInterval(() => void checkForUpdates(false), 4 * 60 * 60 * 1000)
  }

  return {
    getState: () => ({ ...state }),
    checkForUpdates,
    quitAndInstall,
    startSchedule,
  }
}

module.exports = {
  createInitialUpdateState,
  initAutoUpdater,
}
