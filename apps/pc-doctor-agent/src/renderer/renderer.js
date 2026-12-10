const els = {
  pcIdentity: document.getElementById('pcIdentity'),
  offlineSideBadge: document.getElementById('offlineSideBadge'),
  connectionPill: document.getElementById('connectionPill'),
  offlineBanner: document.getElementById('offlineBanner'),
  bannerRetrySyncBtn: document.getElementById('bannerRetrySyncBtn'),
  cleanImpactBanner: document.getElementById('cleanImpactBanner'),
  cleanImpactTitle: document.getElementById('cleanImpactTitle'),
  cleanImpactSub: document.getElementById('cleanImpactSub'),
  dismissImpactBtn: document.getElementById('dismissImpactBtn'),
  updateBanner: document.getElementById('updateBanner'),
  updateBannerTitle: document.getElementById('updateBannerTitle'),
  updateBannerSub: document.getElementById('updateBannerSub'),
  installUpdateBannerBtn: document.getElementById('installUpdateBannerBtn'),
  navJunkBadge: document.getElementById('navJunkBadge'),
  navAppsBadge: document.getElementById('navAppsBadge'),
  navPendingBadge: document.getElementById('navPendingBadge'),
  sidebarPendingText: document.getElementById('sidebarPendingText'),
  autoStartToggle: document.getElementById('autoStartToggle'),
  scoreArc: document.getElementById('scoreArc'),
  scoreValue: document.getElementById('scoreValue'),
  scoreStatusBadge: document.getElementById('scoreStatusBadge'),
  scanMeta: document.getElementById('scanMeta'),
  diskHeadline: document.getElementById('diskHeadline'),
  totalFreedVal: document.getElementById('totalFreedVal'),
  diskBarFill: document.getElementById('diskBarFill'),
  diskUsedText: document.getElementById('diskUsedText'),
  reclaimEstimateText: document.getElementById('reclaimEstimateText'),
  issuesBox: document.getElementById('issuesBox'),
  scanNowBtn: document.getElementById('scanNowBtn'),
  cleanJunkBtn: document.getElementById('cleanJunkBtn'),
  quickDeepCleanBtn: document.getElementById('quickDeepCleanBtn'),
  cpuVal: document.getElementById('cpuVal'),
  cpuSub: document.getElementById('cpuSub'),
  ramVal: document.getElementById('ramVal'),
  ramSub: document.getElementById('ramSub'),
  diskVal: document.getElementById('diskVal'),
  diskSub: document.getElementById('diskSub'),
  tempVal: document.getElementById('tempVal'),
  tempSub: document.getElementById('tempSub'),
  startupCount: document.getElementById('startupCount'),
  startupList: document.getElementById('startupList'),
  reclaimBadge: document.getElementById('reclaimBadge'),
  deepScanBtn: document.getElementById('deepScanBtn'),
  approveCleanBtn: document.getElementById('approveCleanBtn'),
  junkCheckList: document.getElementById('junkCheckList'),
  dupCheckList: document.getElementById('dupCheckList'),
  selectAllDupsBtn: document.getElementById('selectAllDupsBtn'),
  largeFilesCount: document.getElementById('largeFilesCount'),
  largeFilesList: document.getElementById('largeFilesList'),
  scanAppsBtn: document.getElementById('scanAppsBtn'),
  appsTotalBadge: document.getElementById('appsTotalBadge'),
  appsList: document.getElementById('appsList'),
  syncNowHistoryBtn: document.getElementById('syncNowHistoryBtn'),
  historySyncMeta: document.getElementById('historySyncMeta'),
  cleanLogCount: document.getElementById('cleanLogCount'),
  cleanLogsTable: document.getElementById('cleanLogsTable'),
  scanHistoryCount: document.getElementById('scanHistoryCount'),
  scanHistoryTable: document.getElementById('scanHistoryTable'),
  activityList: document.getElementById('activityList'),
  connectedBar: document.getElementById('connectedBar'),
  connectedPcName: document.getElementById('connectedPcName'),
  connectedOwner: document.getElementById('connectedOwner'),
  syncNowBtn: document.getElementById('syncNowBtn'),
  unpairBtn: document.getElementById('unpairBtn'),
  pairingSection: document.getElementById('pairingSection'),
  codeInput: document.getElementById('codeInput'),
  serverInput: document.getElementById('serverInput'),
  pairError: document.getElementById('pairError'),
  pairBtn: document.getElementById('pairBtn'),
  dbPathText: document.getElementById('dbPathText'),
  pendingCountText: document.getElementById('pendingCountText'),
  lastSyncText: document.getElementById('lastSyncText'),
  packagedText: document.getElementById('packagedText'),
  appVersionText: document.getElementById('appVersionText'),
  updateStatusText: document.getElementById('updateStatusText'),
  updateLastCheckedText: document.getElementById('updateLastCheckedText'),
  checkUpdatesBtn: document.getElementById('checkUpdatesBtn'),
  installUpdateBtn: document.getElementById('installUpdateBtn'),
}

const CIRCUMFERENCE = 2 * Math.PI * 60 // r=60 => 376.99
let activeTab = 'overview'
let lastRenderedReportAt = null
let lastRenderedAppsAt = null
let dismissedImpactAt = null

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function fmtSize(mb) {
  const n = Number(mb || 0)
  return n >= 1024 ? `${(n / 1024).toFixed(2)} GB` : `${n.toFixed(1).replace(/\.0$/, '')} MB`
}

function fmtTime(iso) {
  if (!iso) return 'Never'
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function switchTab(tabName) {
  activeTab = tabName
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName)
  })
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('hidden', panel.id !== `tab-${tabName}`)
  })
}

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tab = btn.getAttribute('data-tab')
    if (tab) switchTab(tab)
  })
})

function renderState(state) {
  if (!state) return
  const {
    config,
    identity,
    metrics,
    storageReport,
    spaceApps,
    scanHistory,
    cleanLogs,
    activityLog,
    totalFreedMb,
    pendingSyncCount,
    lastSyncedAt,
    dbPath,
    lastCleanSummary,
    scanning,
    deepScanning,
    appsScanning,
    cleaning,
    syncing,
    isOnline,
    syncStatus,
    offlineBanner,
    isPackaged,
  } = state

  els.pcIdentity.textContent = `${identity.hostname} • Windows`

  if (!els.serverInput.value && config.serverUrl) {
    els.serverInput.value = config.serverUrl
  }

  // Offline-first status pill + persistent banner
  const offlineActive = !isOnline || syncStatus === 'offline' || Boolean(offlineBanner)
  if (offlineActive) {
    els.offlineSideBadge.className = 'sync-badge sync-offline'
    els.connectionPill.textContent = 'Offline — saved locally'
    els.offlineBanner.classList.remove('hidden')
  } else if (config.deviceToken) {
    els.offlineSideBadge.className = 'sync-badge sync-online'
    els.connectionPill.textContent = syncing ? 'Syncing to Cloud...' : 'Synced to Supabase'
    els.offlineBanner.classList.add('hidden')
  } else {
    els.offlineSideBadge.className = 'sync-badge sync-local'
    els.connectionPill.textContent = 'Offline-First SQLite'
    els.offlineBanner.classList.add('hidden')
  }

  // Cleanup Impact Banner
  if (lastCleanSummary && lastCleanSummary.at !== dismissedImpactAt) {
    els.cleanImpactBanner.classList.remove('hidden')
    const delta =
      lastCleanSummary.healthBefore !== null && lastCleanSummary.healthAfter !== null
        ? ` • Health: ${lastCleanSummary.healthBefore}% -> ${lastCleanSummary.healthAfter}% (${
            lastCleanSummary.healthAfter >= lastCleanSummary.healthBefore ? '+' : ''
          }${lastCleanSummary.healthAfter - lastCleanSummary.healthBefore}%)`
        : ''
    els.cleanImpactTitle.textContent = `Freed ${fmtSize(lastCleanSummary.freedMb)}${delta}`
    els.cleanImpactSub.textContent = lastCleanSummary.message
  } else {
    els.cleanImpactBanner.classList.add('hidden')
  }

  // Sidebar counters
  els.sidebarPendingText.textContent = `${pendingSyncCount || 0} pending sync`
  if (pendingSyncCount > 0) {
    els.navPendingBadge.textContent = String(pendingSyncCount)
    els.navPendingBadge.classList.remove('hidden')
  } else {
    els.navPendingBadge.classList.add('hidden')
  }

  if (els.autoStartToggle) {
    els.autoStartToggle.checked = config.autoStart !== false
  }

  // Buttons remain ALWAYS usable offline
  const busy = Boolean(scanning || deepScanning || cleaning)
  els.scanNowBtn.disabled = busy
  els.scanNowBtn.textContent = scanning ? 'Scanning...' : 'Scan Now'

  const junkSize = metrics ? metrics.reclaimableTotalMb ?? metrics.reclaimableJunkMb ?? metrics.tempFilesMb : 0
  els.cleanJunkBtn.disabled = busy
  els.cleanJunkBtn.textContent = cleaning ? 'Cleaning...' : metrics ? `Clean Junk (${fmtSize(junkSize)})` : 'Clean Junk'

  els.quickDeepCleanBtn.disabled = busy
  els.quickDeepCleanBtn.textContent = deepScanning ? 'Scanning...' : 'Deep Clean'

  els.deepScanBtn.disabled = busy
  els.deepScanBtn.textContent = deepScanning ? 'Scanning PC...' : 'Deep Scan PC'

  els.approveCleanBtn.disabled = busy

  els.scanAppsBtn.disabled = Boolean(appsScanning || cleaning)
  els.scanAppsBtn.textContent = appsScanning ? 'Scanning Apps...' : 'Scan Apps'

  els.syncNowBtn.disabled = Boolean(syncing)
  els.syncNowHistoryBtn.disabled = Boolean(syncing)

  // Overview Health Score & Drive C:
  els.totalFreedVal.textContent = fmtSize(totalFreedMb || 0)

  if (metrics) {
    const score = Math.max(0, Math.min(100, Math.round(metrics.healthScore)))
    els.scoreValue.textContent = `${score}%`
    els.scoreArc.style.strokeDasharray = String(CIRCUMFERENCE)
    els.scoreArc.style.strokeDashoffset = String(CIRCUMFERENCE - (score / 100) * CIRCUMFERENCE)

    if (score >= 80) {
      els.scoreArc.style.stroke = '#10b981'
      els.scoreStatusBadge.style.background = '#dcfce7'
      els.scoreStatusBadge.style.color = '#166534'
      els.scoreStatusBadge.textContent = 'Healthy • Optimized'
    } else if (score >= 55) {
      els.scoreArc.style.stroke = '#f59e0b'
      els.scoreStatusBadge.style.background = '#fef3c7'
      els.scoreStatusBadge.style.color = '#92400e'
      els.scoreStatusBadge.textContent = 'Fair — Cleanup Recommended'
    } else {
      els.scoreArc.style.stroke = '#ef4444'
      els.scoreStatusBadge.style.background = '#fee2e2'
      els.scoreStatusBadge.style.color = '#991b1b'
      els.scoreStatusBadge.textContent = 'Needs Cleanup'
    }

    els.scanMeta.textContent = `Last local scan: ${fmtTime(metrics.scannedAt)} • Auto-scans every 60s`
    els.diskHeadline.textContent = `${metrics.diskFreeGb} GB Free of ${metrics.diskTotalGb} GB`
    els.diskBarFill.style.width = `${Math.min(100, Math.max(0, metrics.diskUsagePercent || 0))}%`
    els.diskBarFill.style.background = metrics.diskUsagePercent >= 88 ? '#ef4444' : '#0067c0'
    els.diskUsedText.textContent = `${metrics.diskUsagePercent}% disk used`

    const totalReclaim = metrics.reclaimableTotalMb ?? metrics.reclaimableJunkMb ?? metrics.tempFilesMb ?? 0
    els.reclaimEstimateText.textContent = `Reclaimable junk: ${fmtSize(totalReclaim)}`
    if (totalReclaim > 0) {
      els.navJunkBadge.textContent = fmtSize(totalReclaim)
      els.navJunkBadge.classList.remove('hidden')
    } else {
      els.navJunkBadge.classList.add('hidden')
    }

    if (metrics.issues && metrics.issues.length > 0) {
      els.issuesBox.classList.remove('hidden')
      els.issuesBox.innerHTML = metrics.issues.map((i) => `<div>• ${escapeHtml(i)}</div>`).join('')
    } else {
      els.issuesBox.classList.add('hidden')
    }

    els.cpuVal.textContent = `${metrics.cpuUsagePercent}%`
    els.cpuSub.textContent = `${metrics.cpuCores || 0} CPU cores`
    els.ramVal.textContent = `${metrics.ramUsagePercent}%`
    els.ramSub.textContent = `${metrics.ramUsedGb} / ${metrics.ramTotalGb} GB`
    els.diskVal.textContent = `${metrics.diskFreeGb} GB`
    els.diskSub.textContent = `${metrics.diskUsagePercent}% used`
    els.tempVal.textContent = fmtSize(totalReclaim)
    els.tempSub.textContent = `${(metrics.reclaimableJunkCount ?? metrics.tempFilesCount ?? 0).toLocaleString()} items`

    els.startupCount.textContent = `${metrics.startupAppsCount || 0} apps`
    els.startupList.innerHTML =
      metrics.startupApps && metrics.startupApps.length > 0
        ? metrics.startupApps.slice(0, 16).map((a) => `<span class="chip">${escapeHtml(a)}</span>`).join('')
        : '<span class="muted-xs">No startup apps detected</span>'
  }

  // Deep Storage Report
  if (storageReport) {
    els.reclaimBadge.textContent = `${fmtSize(storageReport.totalReclaimableMb)} reclaimable`
    els.reclaimBadge.className = 'pill pill-online'

    if (lastRenderedReportAt !== storageReport.scannedAt) {
      lastRenderedReportAt = storageReport.scannedAt
      els.junkCheckList.innerHTML = storageReport.junkCategories
        .map(
          (c) => `
          <label class="check-item">
            <input type="checkbox" data-cat="${escapeHtml(c.id)}" ${c.safeAutoSelect && c.sizeMb > 0 ? 'checked' : ''} />
            <div class="item-text-col">
              <div class="item-title">${escapeHtml(c.label)}</div>
              <div class="item-sub">${escapeHtml(c.description)} • ${c.fileCount} item(s)</div>
            </div>
            <span class="item-size">${fmtSize(c.sizeMb)}</span>
          </label>`
        )
        .join('')

      const dupItems = (storageReport.duplicateGroups || []).flatMap((g) =>
        g.duplicates.map((d) => ({ ...d, keepPath: g.keepPath }))
      )
      const oldInstItems = storageReport.oldInstallers || []
      const removableFiles = [
        ...dupItems.map((d) => ({
          title: `Duplicate Copy: ${d.name}`,
          sub: `${d.path} (Original kept: ${d.keepPath})`,
          path: d.path,
          sizeMb: d.sizeMb,
        })),
        ...oldInstItems.map((f) => ({
          title: `Old Setup Installer: ${f.name}`,
          sub: f.path,
          path: f.path,
          sizeMb: f.sizeMb,
        })),
      ]

      if (removableFiles.length > 0) {
        els.dupCheckList.innerHTML = removableFiles
          .map(
            (f) => `
            <label class="check-item" title="${escapeHtml(f.path)}">
              <input type="checkbox" data-file="${escapeHtml(f.path)}" />
              <div class="item-text-col">
                <div class="item-title">${escapeHtml(f.title)}</div>
                <div class="item-sub">${escapeHtml(f.sub)}</div>
              </div>
              <span class="item-size">${fmtSize(f.sizeMb)}</span>
            </label>`
          )
          .join('')
      } else {
        els.dupCheckList.innerHTML =
          '<div class="empty-note">No redundant duplicate copies or old setup installers found.</div>'
      }

      const largeFiles = storageReport.largeFiles || []
      els.largeFilesCount.textContent = `${largeFiles.length} files`
      if (largeFiles.length > 0) {
        els.largeFilesList.innerHTML = largeFiles
          .map(
            (lf) => `
            <label class="check-item" title="${escapeHtml(lf.path)}">
              <input type="checkbox" data-file="${escapeHtml(lf.path)}" />
              <div class="item-text-col">
                <div class="item-title">${escapeHtml(lf.name)}</div>
                <div class="item-sub">${escapeHtml(lf.path)}</div>
              </div>
              <span class="item-size">${fmtSize(lf.sizeMb)}</span>
            </label>`
          )
          .join('')
      } else {
        els.largeFilesList.innerHTML = '<div class="empty-note">No files above 50 MB found in user folders.</div>'
      }
    }
  }

  // Space-Consuming Apps
  if (spaceApps && Array.isArray(spaceApps.apps)) {
    els.navAppsBadge.textContent = String(spaceApps.apps.length)
    els.navAppsBadge.classList.toggle('hidden', spaceApps.apps.length === 0)
    els.appsTotalBadge.textContent = `${spaceApps.apps.length} apps (${fmtSize(spaceApps.totalMeasuredMb)} tracked)`

    if (lastRenderedAppsAt !== spaceApps.scannedAt) {
      lastRenderedAppsAt = spaceApps.scannedAt
      const maxSize = spaceApps.apps[0]?.sizeMb || 1
      els.appsList.innerHTML =
        spaceApps.apps.length > 0
          ? spaceApps.apps
              .map((app) => {
                const pct = Math.max(4, Math.min(100, Math.round((app.sizeMb / maxSize) * 100)))
                const folderPath = app.appDataPath || app.installLocation || ''
                return `
                <div class="app-row">
                  <div class="app-info">
                    <div class="app-name-line">
                      <span class="app-name">${escapeHtml(app.name)}</span>
                      <span class="muted-xs">${escapeHtml(app.publisher || '')}</span>
                      ${
                        app.cacheMb > 0
                          ? `<span class="pill pill-amber">${fmtSize(app.cacheMb)} cache</span>`
                          : ''
                      }
                    </div>
                    <div class="app-bar-track">
                      <div class="app-bar-fill" style="width: ${pct}%"></div>
                    </div>
                  </div>
                  <span class="size-tag">${fmtSize(app.sizeMb)}</span>
                  <div class="app-actions">
                    ${
                      app.appDataPath
                        ? `<button type="button" class="btn-outline-sm" data-app-clean="${escapeHtml(
                            app.appDataPath
                          )}" data-app-name="${escapeHtml(app.name)}">Clean Cache</button>`
                        : ''
                    }
                    ${
                      folderPath
                        ? `<button type="button" class="btn-outline-sm" data-app-open="${escapeHtml(
                            folderPath
                          )}">Folder</button>`
                        : ''
                    }
                    ${
                      app.uninstallString || app.source === 'Windows Registry'
                        ? `<button type="button" class="btn-outline-sm" data-app-uninstall="${escapeHtml(
                            app.uninstallString || ''
                          )}">Uninstall</button>`
                        : ''
                    }
                  </div>
                </div>`
              })
              .join('')
          : '<div class="empty-note">No large applications detected yet.</div>'
    }
  }

  // History & SQLite Logs
  els.cleanLogCount.textContent = `${(cleanLogs || []).length} logs`
  els.cleanLogsTable.innerHTML =
    cleanLogs && cleanLogs.length > 0
      ? cleanLogs
          .map((c) => {
            const delta =
              c.healthBefore !== null && c.healthAfter !== null
                ? ` • Health ${c.healthBefore}% -> ${c.healthAfter}%`
                : ''
            return `
            <div class="history-row">
              <div class="item-text-col">
                <div class="item-title">${escapeHtml(c.summary || c.mode)}</div>
                <div class="item-sub">${fmtTime(c.cleanedAt)}${escapeHtml(delta)} • ${c.removedFiles} deleted</div>
              </div>
              <span class="item-size">${fmtSize(c.freedMb)}</span>
              <span class="pill ${c.synced ? 'pill-online' : 'pill-amber'}">${
                c.synced ? 'Synced' : 'Local Only'
              }</span>
            </div>`
          })
          .join('')
      : '<div class="empty-note">No cleanup runs recorded in local SQLite yet.</div>'

  els.scanHistoryCount.textContent = `${(scanHistory || []).length} scans`
  els.scanHistoryTable.innerHTML =
    scanHistory && scanHistory.length > 0
      ? scanHistory
          .map(
            (s) => `
          <div class="history-row">
            <div class="item-text-col">
              <div class="item-title">Health ${s.healthScore}% (${escapeHtml(s.healthStatus)})</div>
              <div class="item-sub">${fmtTime(s.scannedAt)} • C: ${s.diskFreeGb} GB free • Junk ${fmtSize(
              s.reclaimableMb
            )}</div>
            </div>
            <span class="pill ${s.synced ? 'pill-online' : 'pill-amber'}">${
              s.synced ? 'Synced' : 'Pending Sync'
            }</span>
          </div>`
          )
          .join('')
      : '<div class="empty-note">No local scans stored yet.</div>'

  els.activityList.innerHTML =
    activityLog && activityLog.length > 0
      ? activityLog
          .map(
            (entry) =>
              `<li><span>${escapeHtml(entry.text)}</span><span class="muted-xs">${fmtTime(entry.time)}</span></li>`
          )
          .join('')
      : '<li class="muted-xs">Agent active in local offline-first mode.</li>'

  // Settings & Pairing
  if (config.deviceToken) {
    els.connectedBar.classList.remove('hidden')
    els.pairingSection.classList.add('hidden')
    els.connectedPcName.textContent = config.pcName || identity.hostname
    els.connectedOwner.textContent = `Paired to ${config.ownerEmail || 'Owner'} • Syncs when online`
  } else {
    els.connectedBar.classList.add('hidden')
    els.pairingSection.classList.remove('hidden')
  }

  els.dbPathText.textContent = dbPath || '--'
  els.pendingCountText.textContent = `${pendingSyncCount || 0} record(s) queued in SQLite`
  els.lastSyncText.textContent = lastSyncedAt ? fmtTime(lastSyncedAt) : 'Not synced yet (works offline)'
  els.packagedText.textContent = isPackaged ? 'Installed Windows App (.exe)' : 'Development Mode'

  const updateState = state.updateState
  if (updateState) {
    els.appVersionText.textContent = `v${updateState.currentVersion || '1.1.0'}`
    els.updateStatusText.textContent = updateState.message || 'Automatic updates enabled'
    els.updateLastCheckedText.textContent = updateState.lastCheckedAt
      ? fmtTime(updateState.lastCheckedAt)
      : 'Scheduled on startup'

    const isChecking = updateState.status === 'checking' || updateState.status === 'downloading'
    els.checkUpdatesBtn.disabled = isChecking
    els.checkUpdatesBtn.textContent =
      updateState.status === 'downloading'
        ? `Downloading (${updateState.downloadPercent || 0}%)`
        : updateState.status === 'checking'
        ? 'Checking...'
        : 'Check for Updates'

    const isDownloaded = updateState.status === 'downloaded'
    els.installUpdateBtn.classList.toggle('hidden', !isDownloaded)
    els.installUpdateBannerBtn.classList.toggle('hidden', !isDownloaded)

    const showBanner = ['available', 'downloading', 'downloaded'].includes(updateState.status)
    els.updateBanner.classList.toggle('hidden', !showBanner)
    if (showBanner) {
      els.updateBannerTitle.textContent = isDownloaded
        ? `Update v${updateState.availableVersion || 'new'} Ready to Install`
        : `Downloading Update v${updateState.availableVersion || ''}`
      els.updateBannerSub.textContent = updateState.message || ''
    }
  }
}

// Event Listeners
els.scanNowBtn.addEventListener('click', async () => {
  renderState(await window.soviraAgent.scanNow())
})

els.cleanJunkBtn.addEventListener('click', async () => {
  const { state } = await window.soviraAgent.cleanJunk()
  renderState(state)
})

els.quickDeepCleanBtn.addEventListener('click', async () => {
  switchTab('cleanup')
  renderState(await window.soviraAgent.deepStorageScan())
})

els.deepScanBtn.addEventListener('click', async () => {
  lastRenderedReportAt = null
  renderState(await window.soviraAgent.deepStorageScan())
})

els.selectAllDupsBtn.addEventListener('click', () => {
  els.dupCheckList.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
    cb.checked = true
  })
})

els.approveCleanBtn.addEventListener('click', async () => {
  const categories = Array.from(els.junkCheckList.querySelectorAll('input[data-cat]:checked')).map((el) =>
    el.getAttribute('data-cat')
  )
  const filePaths = [
    ...Array.from(els.dupCheckList.querySelectorAll('input[data-file]:checked')),
    ...Array.from(els.largeFilesList.querySelectorAll('input[data-file]:checked')),
  ].map((el) => el.getAttribute('data-file'))

  if (categories.length === 0 && filePaths.length === 0) {
    window.alert('Select at least one junk category or duplicate/large file first.')
    return
  }

  const ok = window.confirm(
    `Permanently delete ${categories.length} junk category(s) and ${filePaths.length} selected file(s)? This cannot be undone.`
  )
  if (!ok) return

  lastRenderedReportAt = null
  const { state } = await window.soviraAgent.cleanApproved({ categories, filePaths })
  renderState(state)
})

els.scanAppsBtn.addEventListener('click', async () => {
  lastRenderedAppsAt = null
  renderState(await window.soviraAgent.scanApps())
})

els.appsList.addEventListener('click', async (e) => {
  const target = e.target
  if (!(target instanceof HTMLElement)) return

  const cleanPath = target.getAttribute('data-app-clean')
  if (cleanPath) {
    const appName = target.getAttribute('data-app-name') || 'App'
    lastRenderedAppsAt = null
    const { state } = await window.soviraAgent.cleanAppCache({ appDataPath: cleanPath, appName })
    renderState(state)
    return
  }

  const openPath = target.getAttribute('data-app-open')
  if (openPath) {
    await window.soviraAgent.openPath(openPath)
    return
  }

  if (target.hasAttribute('data-app-uninstall')) {
    const uninstallStr = target.getAttribute('data-app-uninstall') || ''
    await window.soviraAgent.uninstallApp(uninstallStr)
  }
})

els.dismissImpactBtn.addEventListener('click', () => {
  els.cleanImpactBanner.classList.add('hidden')
  dismissedImpactAt = Date.now().toString()
  window.soviraAgent.getState().then((st) => {
    dismissedImpactAt = st?.lastCleanSummary?.at || dismissedImpactAt
  })
})

const triggerSync = async () => renderState(await window.soviraAgent.syncNow())
els.bannerRetrySyncBtn.addEventListener('click', triggerSync)
els.syncNowBtn.addEventListener('click', triggerSync)
els.syncNowHistoryBtn.addEventListener('click', triggerSync)

els.autoStartToggle.addEventListener('change', async () => {
  renderState(await window.soviraAgent.setAutoStart(els.autoStartToggle.checked))
})

els.codeInput.addEventListener('input', () => {
  const clean = els.codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
  els.codeInput.value = clean.length > 3 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean
})

els.pairBtn.addEventListener('click', async () => {
  const code = els.codeInput.value.trim()
  const serverUrl = els.serverInput.value.trim()
  els.pairError.classList.add('hidden')
  if (!code) {
    els.pairError.textContent = 'Enter your 6-character pairing code from sovira.com.ng.'
    els.pairError.classList.remove('hidden')
    return
  }
  els.pairBtn.disabled = true
  els.pairBtn.textContent = 'Connecting...'
  try {
    const newState = await window.soviraAgent.pair({ code, serverUrl })
    els.codeInput.value = ''
    renderState(newState)
  } catch (err) {
    els.pairError.textContent = err.message || 'Could not reach server. Local offline tools still work.'
    els.pairError.classList.remove('hidden')
  } finally {
    els.pairBtn.disabled = false
    els.pairBtn.textContent = 'Connect PC to Sovira Account'
  }
})

els.unpairBtn.addEventListener('click', async () => {
  renderState(await window.soviraAgent.unpair())
})

els.checkUpdatesBtn.addEventListener('click', async () => {
  renderState(await window.soviraAgent.checkForUpdates())
})

const triggerInstallUpdate = () => window.soviraAgent.installUpdate()
els.installUpdateBtn.addEventListener('click', triggerInstallUpdate)
els.installUpdateBannerBtn.addEventListener('click', triggerInstallUpdate)

window.soviraAgent.onStateUpdate(renderState)
window.soviraAgent.getState().then(renderState)
