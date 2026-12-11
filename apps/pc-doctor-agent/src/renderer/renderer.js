const els = {
  pcIdentity: document.getElementById('pcIdentity'),
  ownerPlanBadge: document.getElementById('ownerPlanBadge'),
  settingsProBadge: document.getElementById('settingsProBadge'),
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
  scoreHintText: document.getElementById('scoreHintText'),
  scanMeta: document.getElementById('scanMeta'),
  diskHeadline: document.getElementById('diskHeadline'),
  totalFreedVal: document.getElementById('totalFreedVal'),
  diskBarFill: document.getElementById('diskBarFill'),
  diskUsedText: document.getElementById('diskUsedText'),
  reclaimEstimateText: document.getElementById('reclaimEstimateText'),
  issuesBox: document.getElementById('issuesBox'),
  scanNowBtn: document.getElementById('scanNowBtn'),
  boostRamBtn: document.getElementById('boostRamBtn'),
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
  processCount: document.getElementById('processCount'),
  processList: document.getElementById('processList'),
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
  locatePcBtn: document.getElementById('locatePcBtn'),
  scanDeletedBtn: document.getElementById('scanDeletedBtn'),
  openMapBtn: document.getElementById('openMapBtn'),
  locCityText: document.getElementById('locCityText'),
  locCoordsText: document.getElementById('locCoordsText'),
  locIpText: document.getElementById('locIpText'),
  locSourceText: document.getElementById('locSourceText'),
  deletedCountBadge: document.getElementById('deletedCountBadge'),
  deletedFilesList: document.getElementById('deletedFilesList'),
  captureDnaBtn: document.getElementById('captureDnaBtn'),
  dnaUuidText: document.getElementById('dnaUuidText'),
  dnaSerialText: document.getElementById('dnaSerialText'),
  dnaNetText: document.getElementById('dnaNetText'),
  dnaAppsCountText: document.getElementById('dnaAppsCountText'),
  dnaAppsList: document.getElementById('dnaAppsList'),
  licenseBanner: document.getElementById('licenseBanner'),
  licenseBannerTitle: document.getElementById('licenseBannerTitle'),
  licenseBannerSub: document.getElementById('licenseBannerSub'),
  openActivateBtn: document.getElementById('openActivateBtn'),
  cpuGuardBanner: document.getElementById('cpuGuardBanner'),
  cpuGuardTitle: document.getElementById('cpuGuardTitle'),
  cpuGuardSub: document.getElementById('cpuGuardSub'),
  cpuGuardFixBtn: document.getElementById('cpuGuardFixBtn'),
  preExamModeBtn: document.getElementById('preExamModeBtn'),
  toolsPreExamBtn: document.getElementById('toolsPreExamBtn'),
  restoreStartupBtn: document.getElementById('restoreStartupBtn'),
  refreshToolsBtn: document.getElementById('refreshToolsBtn'),
  browserTotalBadge: document.getElementById('browserTotalBadge'),
  browserList: document.getElementById('browserList'),
  batteryRiskBadge: document.getElementById('batteryRiskBadge'),
  batteryRiskAlert: document.getElementById('batteryRiskAlert'),
  battChargeText: document.getElementById('battChargeText'),
  battWearText: document.getElementById('battWearText'),
  battCapText: document.getElementById('battCapText'),
  battTempText: document.getElementById('battTempText'),
  smartHealthBadge: document.getElementById('smartHealthBadge'),
  smartStatusText: document.getElementById('smartStatusText'),
  smartPredictText: document.getElementById('smartPredictText'),
  defenderText: document.getElementById('defenderText'),
  firewallText: document.getElementById('firewallText'),
  scanUpdatesAppsBtn: document.getElementById('scanUpdatesAppsBtn'),
  upgradeAllAppsBtn: document.getElementById('upgradeAllAppsBtn'),
  outdatedAppsList: document.getElementById('outdatedAppsList'),
  autoCleanSelect: document.getElementById('autoCleanSelect'),
  startWifiBtn: document.getElementById('startWifiBtn'),
  stopWifiBtn: document.getElementById('stopWifiBtn'),
  wifiStatusPill: document.getElementById('wifiStatusPill'),
  wifiActiveBox: document.getElementById('wifiActiveBox'),
  wifiQrImg: document.getElementById('wifiQrImg'),
  wifiUrlText: document.getElementById('wifiUrlText'),
  wifiPinText: document.getElementById('wifiPinText'),
  wifiAdapterRow: document.getElementById('wifiAdapterRow'),
  wifiAdapterSelect: document.getElementById('wifiAdapterSelect'),
  wifiConnectedBox: document.getElementById('wifiConnectedBox'),
  allowFirewallBtn: document.getElementById('allowFirewallBtn'),
  phoneBridgeControls: document.getElementById('phoneBridgeControls'),
  phoneFolderTabs: document.getElementById('phoneFolderTabs'),
  phoneUpBtn: document.getElementById('phoneUpBtn'),
  phoneBreadcrumb: document.getElementById('phoneBreadcrumb'),
  phoneRefreshBtn: document.getElementById('phoneRefreshBtn'),
  phoneUploadHereBtn: document.getElementById('phoneUploadHereBtn'),
  phoneSearchBtn: document.getElementById('phoneSearchBtn'),
  phoneExplorerSub: document.getElementById('phoneExplorerSub'),
  phoneExplorerCount: document.getElementById('phoneExplorerCount'),
  phoneExplorerSearch: document.getElementById('phoneExplorerSearch'),
  phoneExplorerList: document.getElementById('phoneExplorerList'),
  pickShareFilesBtn: document.getElementById('pickShareFilesBtn'),
  openReceivedDirBtn: document.getElementById('openReceivedDirBtn'),
  wifiSharedList: document.getElementById('wifiSharedList'),
  wifiReceivedList: document.getElementById('wifiReceivedList'),
  testLockAlarmBtn: document.getElementById('testLockAlarmBtn'),
  winfrWarnText: document.getElementById('winfrWarnText'),
  launchWinfrBtn: document.getElementById('launchWinfrBtn'),
  runEmergencyBackupBtn: document.getElementById('runEmergencyBackupBtn'),
  backupResultText: document.getElementById('backupResultText'),
  winOemKeyText: document.getElementById('winOemKeyText'),
  vaultNameInput: document.getElementById('vaultNameInput'),
  vaultKeyInput: document.getElementById('vaultKeyInput'),
  saveVaultKeyBtn: document.getElementById('saveVaultKeyBtn'),
  vaultKeysList: document.getElementById('vaultKeysList'),
  activateModal: document.getElementById('activateModal'),
  closeActivateModalBtn: document.getElementById('closeActivateModalBtn'),
  licenseCodeInput: document.getElementById('licenseCodeInput'),
  licenseErrorBox: document.getElementById('licenseErrorBox'),
  licenseSuccessBox: document.getElementById('licenseSuccessBox'),
  submitLicenseBtn: document.getElementById('submitLicenseBtn'),
  buyOnlineBtn: document.getElementById('buyOnlineBtn'),
  whatsappReceiptBtn: document.getElementById('whatsappReceiptBtn'),
}

let latestMapUrl = null
let latestPhoneBridgeKey = null
let currentPhonePath = ''
let currentPhoneTab = 'All Storage'
let currentPhoneShortcuts = {}
let phoneBridgeLoading = false
let phoneBridgeItems = []
let phoneBridgeSearchMode = false
let phoneBridgeError = null
let latestWifiSaveDir = null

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
    boosting,
    syncing,
    isOnline,
    syncStatus,
    offlineBanner,
    isPackaged,
  } = state

  els.pcIdentity.textContent = `${identity.hostname} • Windows`

  const isLifetimePro =
    Boolean(config.isLifetimePro) ||
    String(config.ownerEmail || '').trim().toLowerCase() === 'adielasam2015@gmail.com'
  if (els.ownerPlanBadge) {
    els.ownerPlanBadge.classList.toggle('hidden', !isLifetimePro)
  }
  if (els.settingsProBadge) {
    els.settingsProBadge.classList.toggle('hidden', !isLifetimePro)
  }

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
    els.connectionPill.textContent = syncing ? 'Syncing to Cloud...' : 'Synced to Sovira Cloud'
    els.offlineBanner.classList.add('hidden')
  } else {
    els.offlineSideBadge.className = 'sync-badge sync-local'
    els.connectionPill.textContent = 'Active on This PC'
    els.offlineBanner.classList.add('hidden')
  }

  // Cleanup / RAM Boost Impact Banner
  if (lastCleanSummary && lastCleanSummary.at !== dismissedImpactAt) {
    els.cleanImpactBanner.classList.remove('hidden')
    const delta =
      lastCleanSummary.healthBefore !== null && lastCleanSummary.healthAfter !== null
        ? ` • Health: ${lastCleanSummary.healthBefore}% -> ${lastCleanSummary.healthAfter}% (${
            lastCleanSummary.healthAfter >= lastCleanSummary.healthBefore ? '+' : ''
          }${lastCleanSummary.healthAfter - lastCleanSummary.healthBefore}%)`
        : ''
    if (lastCleanSummary.kind === 'boost_ram') {
      els.cleanImpactTitle.textContent =
        lastCleanSummary.freedMb > 0
          ? `Boosted ${fmtSize(lastCleanSummary.freedMb)} RAM${delta}`
          : `RAM Optimized${delta}`
    } else {
      els.cleanImpactTitle.textContent = `Freed ${fmtSize(lastCleanSummary.freedMb)}${delta}`
    }
    els.cleanImpactSub.textContent = lastCleanSummary.message
  } else {
    els.cleanImpactBanner.classList.add('hidden')
  }

  // Sidebar counters
  els.sidebarPendingText.textContent =
    pendingSyncCount > 0 ? `${pendingSyncCount} pending sync` : 'Up to date'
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
  const busy = Boolean(scanning || deepScanning || cleaning || boosting)
  els.scanNowBtn.disabled = busy
  els.scanNowBtn.textContent = scanning ? 'Scanning...' : 'Scan Now'

  if (els.boostRamBtn) {
    els.boostRamBtn.disabled = busy
    els.boostRamBtn.textContent = boosting ? 'Boosting RAM...' : 'Boost RAM'
  }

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
    const totalReclaim = metrics.reclaimableTotalMb ?? metrics.reclaimableJunkMb ?? metrics.tempFilesMb ?? 0
    const isPerfBottleneck =
      totalReclaim < 25 &&
      (metrics.diskUsagePercent || 0) < 85 &&
      ((metrics.cpuUsagePercent || 0) >= 80 || (metrics.ramUsagePercent || 0) >= 80)

    els.scoreValue.textContent = `${score}%`
    els.scoreArc.style.strokeDasharray = String(CIRCUMFERENCE)
    els.scoreArc.style.strokeDashoffset = String(CIRCUMFERENCE - (score / 100) * CIRCUMFERENCE)

    if (score >= 80) {
      els.scoreArc.style.stroke = '#10b981'
      els.scoreStatusBadge.style.background = '#dcfce7'
      els.scoreStatusBadge.style.color = '#166534'
      els.scoreStatusBadge.textContent = 'Healthy • Optimized'
      if (els.scoreHintText) {
        els.scoreHintText.textContent = 'Your PC is clean and running smoothly.'
      }
    } else if (score >= 55) {
      els.scoreArc.style.stroke = '#f59e0b'
      els.scoreStatusBadge.style.background = '#fef3c7'
      els.scoreStatusBadge.style.color = '#92400e'
      els.scoreStatusBadge.textContent = isPerfBottleneck
        ? 'Fair — High Memory / CPU Load'
        : 'Fair — Tune-Up Recommended'
      if (els.scoreHintText) {
        els.scoreHintText.textContent = isPerfBottleneck
          ? 'Click Boost RAM or close heavy background apps below.'
          : 'Score improves immediately when junk, duplicates & memory are optimized.'
      }
    } else {
      els.scoreArc.style.stroke = '#ef4444'
      els.scoreStatusBadge.style.background = '#fee2e2'
      els.scoreStatusBadge.style.color = '#991b1b'
      els.scoreStatusBadge.textContent = isPerfBottleneck ? 'High Memory / CPU Load' : 'Needs Cleanup'
      if (els.scoreHintText) {
        els.scoreHintText.textContent = isPerfBottleneck
          ? 'Junk is low — click Boost RAM or close heavy background apps below.'
          : 'Score improves immediately when junk, duplicates & memory are optimized.'
      }
    }

    els.scanMeta.textContent = `Last local scan: ${fmtTime(metrics.scannedAt)} • Auto-scans every 60s`
    els.diskHeadline.textContent = `${metrics.diskFreeGb} GB Free of ${metrics.diskTotalGb} GB`
    els.diskBarFill.style.width = `${Math.min(100, Math.max(0, metrics.diskUsagePercent || 0))}%`
    els.diskBarFill.style.background = metrics.diskUsagePercent >= 88 ? '#ef4444' : '#0067c0'
    els.diskUsedText.textContent = `${metrics.diskUsagePercent}% disk used`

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

    // Running Memory & CPU Hogs
    const procs = Array.isArray(metrics.topProcesses) ? metrics.topProcesses : []
    if (els.processCount) {
      els.processCount.textContent = `${procs.length} active`
    }
    if (els.processList) {
      els.processList.innerHTML =
        procs.length > 0
          ? procs
              .map((p) => {
                const instLabel = p.instances > 1 ? ` • ${p.instances} processes` : ''
                return `
                <div class="process-row">
                  <div class="item-text-col">
                    <div class="item-title">${escapeHtml(p.name)}</div>
                    <div class="item-sub">CPU time: ${Number(p.cpuSec || 0).toFixed(1)}s${escapeHtml(instLabel)}</div>
                  </div>
                  <div class="process-meta">
                    <span class="item-size">${fmtSize(p.memoryMb)}</span>
                    ${
                      p.protected
                        ? '<span class="pill pill-neutral">System</span>'
                        : `<button type="button" class="btn-danger-sm" data-end-proc="${escapeHtml(
                            p.name
                          )}" data-end-pid="${Number(p.pid || 0)}">End Task</button>`
                    }
                  </div>
                </div>`
              })
              .join('')
          : '<div class="empty-note">Run a scan to inspect running memory &amp; CPU processes.</div>'
    }

    // Interactive Windows Startup Programs
    const startupItems = Array.isArray(metrics.startupItems)
      ? metrics.startupItems
      : Array.isArray(metrics.startupApps)
      ? metrics.startupApps.map((name) => ({
          name,
          location: 'HKCU',
          command: '',
          enabled: true,
          manageable: false,
        }))
      : []

    els.startupCount.textContent = `${metrics.startupAppsCount || 0} active`
    els.startupList.innerHTML =
      startupItems.length > 0
        ? startupItems
            .slice(0, 16)
            .map((item) => {
              const locLabel =
                item.location === 'HKCU'
                  ? 'User Startup'
                  : item.location === 'HKLM'
                  ? 'System Startup'
                  : 'Startup Folder'
              return `
              <div class="startup-row">
                <div class="item-text-col">
                  <div class="item-title">${escapeHtml(item.name)}</div>
                  <div class="item-sub">${locLabel} • ${item.enabled ? 'Enabled at boot' : 'Disabled'}</div>
                </div>
                <div class="startup-meta">
                  <span class="pill ${item.enabled ? 'pill-online' : 'pill-neutral'}">${
                    item.enabled ? 'Enabled' : 'Disabled'
                  }</span>
                  ${
                    item.manageable
                      ? `<label class="switch" title="Toggle Windows auto-start for ${escapeHtml(item.name)}">
                          <input type="checkbox" data-startup-toggle="${escapeHtml(item.name)}" ${
                            item.enabled ? 'checked' : ''
                          } />
                          <span class="switch-slider"></span>
                        </label>`
                      : '<span class="pill pill-neutral">Protected</span>'
                  }
                </div>
              </div>`
            })
            .join('')
        : '<div class="empty-note">No startup apps detected.</div>'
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

  // History Logs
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
                <div class="item-sub">${fmtTime(c.cleanedAt)}${escapeHtml(delta)} • ${c.removedFiles} ${
              c.mode && String(c.mode).includes('boost_ram') ? 'trimmed' : 'deleted'
            }</div>
              </div>
              <span class="item-size">${fmtSize(c.freedMb)}</span>
              <span class="pill ${c.synced ? 'pill-online' : 'pill-amber'}">${
                c.synced ? 'Synced' : 'Saved Locally'
              }</span>
            </div>`
          })
          .join('')
      : '<div class="empty-note">No cleanup runs recorded yet.</div>'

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
      : '<li class="muted-xs">Protection active on this PC.</li>'

  // Recovery, PC DNA & Find My PC Location Tracker
  const loc = state.location
  if (els.locatePcBtn) {
    els.locatePcBtn.disabled = Boolean(state.locating)
    els.locatePcBtn.textContent = state.locating ? 'Locating...' : 'Locate PC Now'
  }
  if (els.scanDeletedBtn) {
    els.scanDeletedBtn.disabled = Boolean(state.recoveryBusy)
    els.scanDeletedBtn.textContent = state.recoveryBusy ? 'Scanning...' : 'Scan Deleted Files'
  }
  if (els.captureDnaBtn) {
    els.captureDnaBtn.disabled = Boolean(state.recoveryBusy)
  }

  if (loc && els.locCityText) {
    els.locCityText.textContent = [loc.city, loc.region, loc.country].filter(Boolean).join(', ') || 'Unknown'
    els.locCoordsText.textContent =
      loc.latitude !== null && loc.longitude !== null
        ? `${Number(loc.latitude).toFixed(5)}, ${Number(loc.longitude).toFixed(5)}`
        : 'Unavailable offline'
    els.locIpText.textContent = [loc.publicIp, loc.isp].filter(Boolean).join(' • ') || '--'
    els.locSourceText.textContent = `${loc.source} (${fmtTime(loc.locatedAt)})`
    latestMapUrl = loc.mapsUrl || null
    if (els.openMapBtn) {
      els.openMapBtn.classList.toggle('hidden', !latestMapUrl)
    }
  }

  const deleted = state.deletedFiles
  if (deleted && els.deletedFilesList) {
    els.deletedCountBadge.textContent = `${deleted.totalCount} items (${fmtSize(deleted.totalMb)})`
    if (deleted.items && deleted.items.length > 0) {
      els.deletedFilesList.innerHTML = deleted.items
        .map(
          (item) => `
          <div class="history-row">
            <div class="item-text-col">
              <div class="item-title">${escapeHtml(item.name)}</div>
              <div class="item-sub">${escapeHtml(item.originalDir || 'Original folder')} ${
            item.deletedDate ? '• Deleted ' + escapeHtml(item.deletedDate) : ''
          }</div>
            </div>
            <span class="item-size">${fmtSize(item.sizeMb)}</span>
            <button
              type="button"
              class="btn-outline-sm"
              data-restore-path="${escapeHtml(item.recyclePath)}"
              data-restore-dir="${escapeHtml(item.originalDir || '')}"
              data-restore-name="${escapeHtml(item.name)}"
            >Restore</button>
          </div>`
        )
        .join('')
    } else {
      els.deletedFilesList.innerHTML =
        '<div class="empty-note">Recycle Bin is empty. Deleted files sent to Recycle Bin will appear here for 1-click recovery.</div>'
    }
  }

  const dna = state.pcDna
  if (dna && els.dnaUuidText) {
    els.dnaUuidText.textContent = dna.hardwareUuid || '--'
    els.dnaSerialText.textContent = `${dna.biosSerial || '--'} • ${dna.diskModel || ''}`
    els.dnaNetText.textContent = `${dna.localIp || '--'} (${dna.macAddress || '--'})`
    els.dnaAppsCountText.textContent = `${dna.appsCount || 0} apps backed up`

    if (els.dnaAppsList && Array.isArray(dna.installedApps) && dna.installedApps.length > 0) {
      els.dnaAppsList.innerHTML = dna.installedApps
        .slice(0, 35)
        .map(
          (app) => `
          <div class="history-row">
            <div class="item-text-col">
              <div class="item-title">${escapeHtml(app.name)}</div>
              <div class="item-sub">${escapeHtml(app.publisher || 'Windows App')}${
            app.version ? ' • v' + escapeHtml(app.version) : ''
          }</div>
            </div>
            <button type="button" class="btn-outline-sm" data-reinstall-app="${escapeHtml(app.name)}">
              Reinstall
            </button>
          </div>`
        )
        .join('')
    }
  }

  // v1.4.1 Licence Banner (Hidden cleanly during Free Launch Mode; activates automatically if monetization is turned on)
  const lic = state.licenseState
  if (lic && els.licenseBanner && els.licenseBannerTitle) {
    if (lic.status === 'free_edition') {
      els.licenseBanner.classList.add('hidden')
    } else if (lic.status === 'licensed') {
      els.licenseBanner.classList.remove('hidden')
      els.licenseBannerTitle.textContent = `Lifetime Pro Active (${lic.code})`
      els.licenseBannerSub.textContent = `Hardware-locked to this PC • Offline grace: ${lic.graceDaysLeft ?? 14} days`
      els.openActivateBtn.textContent = 'Licence Info'
    } else if (lic.status === 'trial') {
      els.licenseBanner.classList.remove('hidden')
      els.licenseBannerTitle.textContent = `Free Trial: ${lic.daysLeft ?? 14} Day(s) Remaining`
      els.licenseBannerSub.textContent = 'One-time ₦4,000 Lifetime Licence — Paystack or transfer to 0138909032'
      els.openActivateBtn.textContent = 'Activate Key'
    } else {
      els.licenseBanner.classList.remove('hidden')
      els.licenseBannerTitle.textContent = 'Trial Expired — Activation Required (₦4,000 One-Time)'
      els.licenseBannerSub.textContent = lic.message || 'Enter your Sovira activation key to unlock all Pro features.'
      els.openActivateBtn.textContent = 'Unlock Now'
    }
  }

  const guard = state.cpuGuardAlert
  if (els.cpuGuardBanner) {
    if (guard) {
      els.cpuGuardBanner.classList.remove('hidden')
      els.cpuGuardTitle.textContent = `CPU/RAM Guard Alert (${guard.durationMin}+ mins above 85%)`
      els.cpuGuardSub.textContent = `CPU ${guard.cpuPercent}% • RAM ${guard.ramPercent}% • Top hog: ${guard.topHogName} (${fmtSize(guard.topHogMb)})`
    } else {
      els.cpuGuardBanner.classList.add('hidden')
    }
  }

  // Browser Saver
  if (state.browsers && els.browserList) {
    els.browserTotalBadge.textContent = fmtSize(state.browsers.totalMb)
    const blist = state.browsers.browsers || []
    els.browserList.innerHTML = blist.length
      ? blist
          .map(
            (b) => `
          <div class="history-row">
            <div class="item-text-col">
              <div class="item-title">${escapeHtml(b.name)}</div>
              <div class="item-sub">${b.processCount} tabs/processes running</div>
            </div>
            <span class="item-size">${fmtSize(b.memoryMb)}</span>
            <button type="button" class="btn-outline-sm" data-browser-restart="${escapeHtml(b.processName)}" data-browser-exe="${escapeHtml(b.exePath || '')}">Restart Cleanly</button>
            <button type="button" class="btn-outline-sm" data-browser-close="${escapeHtml(b.processName)}">Close</button>
          </div>`
          )
          .join('')
      : '<div class="empty-note">No heavy Chrome/Edge/Brave/Firefox processes currently running.</div>'
  }

  // Heat & Battery Health
  if (state.batteryThermal && els.battChargeText) {
    const bt = state.batteryThermal
    els.battChargeText.textContent = bt.hasBattery
      ? `${bt.chargePercent ?? '--'}% (${bt.isCharging ? 'Charging' : 'On Battery'})`
      : 'Desktop / AC Power'
    els.battWearText.textContent =
      bt.wearPercent !== null && bt.wearPercent !== undefined
        ? `${bt.wearPercent}% wear (${100 - bt.wearPercent}% health)`
        : 'N/A'
    els.battCapText.textContent =
      bt.designCapacityMwh && bt.fullChargeCapacityMwh
        ? `${bt.fullChargeCapacityMwh.toLocaleString()} / ${bt.designCapacityMwh.toLocaleString()} mWh`
        : 'N/A'
    els.battTempText.textContent =
      bt.cpuTempC !== null && bt.cpuTempC !== undefined ? `${bt.cpuTempC} °C` : 'Sensor not exposed'
    els.batteryRiskBadge.textContent = bt.shutdownRisk ? 'Shutdown Risk!' : 'Normal'
    els.batteryRiskBadge.className = `pill ${bt.shutdownRisk ? 'pill-amber' : 'pill-online'}`
    if (bt.shutdownRisk && bt.riskReason) {
      els.batteryRiskAlert.textContent = bt.riskReason
      els.batteryRiskAlert.classList.remove('hidden')
    } else {
      els.batteryRiskAlert.classList.add('hidden')
    }
  }

  // SMART Disk & Security
  if (state.securitySmart && els.smartStatusText) {
    const ss = state.securitySmart
    els.smartStatusText.textContent = ss.diskHealthStatus || 'Healthy'
    els.smartPredictText.textContent = ss.smartPredictFailure ? 'WARNING: Backup Disk Now!' : 'No failure predicted'
    els.defenderText.textContent =
      ss.defenderRealtimeEnabled === true
        ? 'Real-Time Protection Active'
        : ss.defenderRealtimeEnabled === false
        ? 'Disabled (Action Recommended)'
        : 'Managed by Windows'
    els.firewallText.textContent =
      ss.firewallEnabled === true ? 'Active' : ss.firewallEnabled === false ? 'Disabled' : 'Managed'
    els.smartHealthBadge.textContent = ss.smartPredictFailure ? 'At Risk' : 'Protected'
    els.smartHealthBadge.className = `pill ${ss.smartPredictFailure ? 'pill-amber' : 'pill-online'}`
  }

  // Outdated Apps (winget)
  if (state.outdatedApps && els.outdatedAppsList) {
    const olist = state.outdatedApps.apps || []
    els.outdatedAppsList.innerHTML = olist.length
      ? olist
          .map(
            (a) => `
          <div class="history-row">
            <div class="item-text-col">
              <div class="item-title">${escapeHtml(a.name)}</div>
              <div class="item-sub">${escapeHtml(a.currentVersion)} → ${escapeHtml(a.availableVersion)}</div>
            </div>
            <button type="button" class="btn-outline-sm" data-upgrade-id="${escapeHtml(a.id)}">Update</button>
          </div>`
          )
          .join('')
      : '<div class="empty-note">All checked Windows software is up to date!</div>'
  }

  if (els.autoCleanSelect && state.autoCleanSchedule) {
    els.autoCleanSelect.value = state.autoCleanSchedule
  }

  // Wi-Fi Transfer
  const wt = state.wifiTransfer
  if (wt && els.wifiStatusPill) {
    latestWifiSaveDir = wt.saveDir || null
    els.wifiStatusPill.textContent = wt.running ? 'Active on Wi-Fi' : 'Stopped'
    els.wifiStatusPill.className = `pill ${wt.running ? 'pill-online' : 'pill-neutral'}`
    els.startWifiBtn.classList.toggle('hidden', wt.running)
    els.stopWifiBtn.classList.toggle('hidden', !wt.running)
    els.wifiActiveBox.classList.toggle('hidden', !wt.running)
    if (wt.running && wt.url) {
      els.wifiUrlText.textContent = wt.url
      els.wifiPinText.textContent = wt.pin || '------'
      if (wt.qrDataUrl) {
        els.wifiQrImg.src = wt.qrDataUrl
        els.wifiQrImg.classList.remove('hidden')
      } else {
        els.wifiQrImg.classList.add('hidden')
      }
      if (els.wifiAdapterSelect && Array.isArray(wt.interfaces) && wt.interfaces.length > 0) {
        els.wifiAdapterRow.classList.toggle('hidden', wt.interfaces.length < 2)
        const currentOpts = Array.from(els.wifiAdapterSelect.options).map((o) => o.value).join(',')
        const nextOpts = wt.interfaces.map((i) => i.address).join(',')
        if (currentOpts !== nextOpts) {
          els.wifiAdapterSelect.innerHTML = wt.interfaces
            .map((i) => `<option value="${escapeHtml(i.address)}">${escapeHtml(i.label)}</option>`)
            .join('')
        }
        els.wifiAdapterSelect.value = wt.ip || wt.interfaces[0].address
      }
      if (els.wifiConnectedBox) {
        const devs = wt.connectedDevices || []
        els.wifiConnectedBox.innerHTML = devs.length
          ? devs
              .map(
                (d) =>
                  `<span class="pill pill-online" style="margin-top:6px;display:inline-block;">● Connected: ${escapeHtml(
                    d.name
                  )} (${escapeHtml(d.ip)})</span>`
              )
              .join(' ')
          : '<span class="muted-xs" style="margin-top:6px;display:inline-block;">Waiting for phone to connect...</span>'
      }
    }
    els.wifiSharedList.innerHTML =
      wt.sharedFiles && wt.sharedFiles.length
        ? wt.sharedFiles
            .map(
              (f) => `<div class="history-row"><div class="item-text-col"><div class="item-title">${escapeHtml(f.name)}</div><div class="item-sub">${escapeHtml(f.path)} ${
                f.sentDirectToPhone
                  ? `• Sent straight to Phone ${escapeHtml(f.savedOnPhoneFolder || 'Download')} ✓`
                  : f.downloadedCount > 0
                  ? '• Downloaded by phone ✓'
                  : '• Ready on phone'
              }</div></div><span class="item-size">${fmtSize(f.sizeMb)}</span></div>`
            )
            .join('')
        : '<div class="empty-note">No PC files sent yet. Click "Share PC Files to Phone" or "Upload PC File Here" to send straight to your phone.</div>'
    els.wifiReceivedList.innerHTML =
      wt.receivedFiles && wt.receivedFiles.length
        ? wt.receivedFiles
            .map(
              (f) => `<div class="history-row"><div class="item-text-col"><div class="item-title">${escapeHtml(f.name)}</div><div class="item-sub">Received ${fmtTime(f.receivedAt)}</div></div><span class="item-size">${fmtSize(f.sizeMb)}</span></div>`
            )
            .join('')
        : '<div class="empty-note">Files sent from your phone save automatically to Downloads\\Sovira-Transfer.</div>'

    // Connected Phone File Explorer — Full Native Bridge (Sovira Phone Link) OR Browser Fallback
    const pb = wt.phoneBridge
    if (pb && pb.connected && els.phoneExplorerList) {
      currentPhoneShortcuts = pb.shortcuts || {}
      els.phoneBridgeControls.classList.remove('hidden')
      const freeTxt =
        pb.freeGb !== null && pb.totalGb !== null ? ` • ${pb.freeGb} GB free of ${pb.totalGb} GB` : ''
      els.phoneExplorerSub.textContent = `● Connected to ${pb.deviceName || 'Android Phone'} (Android ${
        pb.androidVersion || ''
      })${freeTxt} — Full Wi-Fi File Manager Active`
      els.phoneExplorerCount.className = 'pill pill-online'

      const bridgeKey = `${pb.ip}:${pb.port}:${pb.connectedAt || ''}`
      if (latestPhoneBridgeKey !== bridgeKey) {
        latestPhoneBridgeKey = bridgeKey
        currentPhonePath = ''
        currentPhoneTab = 'All Storage'
        phoneBridgeSearchMode = false
        void loadPhoneBridgeFolder('')
      } else {
        renderPhoneBridgeItems()
      }
    } else {
      latestPhoneBridgeKey = null
      if (els.phoneBridgeControls) els.phoneBridgeControls.classList.add('hidden')
      const pl = wt.phoneLibrary
      if (pl && els.phoneExplorerList) {
        const allPhoneFiles = pl.files || []
        els.phoneExplorerCount.className = `pill ${allPhoneFiles.length ? 'pill-online' : 'pill-neutral'}`
        els.phoneExplorerCount.textContent = allPhoneFiles.length ? `${allPhoneFiles.length} files` : 'Waiting'
        if (allPhoneFiles.length > 0) {
          els.phoneExplorerSub.textContent = `Showing ${allPhoneFiles.length} selected file(s) from ${
            pl.deviceName || 'Connected Phone'
          }. For ALL folders automatically, install Sovira Phone Link from the phone page.`
          els.phoneExplorerList.innerHTML = allPhoneFiles
            .slice(0, 80)
            .map(
              (f) => `
              <div class="history-row">
                <div class="item-text-col">
                  <div class="item-title">${escapeHtml(f.name)}</div>
                  <div class="item-sub">${escapeHtml(f.relativePath || f.name)}</div>
                </div>
                <span class="item-size">${fmtSize(f.sizeMb)}</span>
                <button
                  type="button"
                  class="btn-outline-sm"
                  data-pull-phone-file="${escapeHtml(f.id)}"
                  ${f.status === 'pulling' ? 'disabled' : ''}
                >${
                  f.status === 'saved_to_pc'
                    ? 'Saved ✓'
                    : f.status === 'pulling'
                    ? 'Pulling...'
                    : 'Pull to PC'
                }</button>
              </div>`
            )
            .join('')
        } else {
          els.phoneExplorerSub.textContent =
            'View ALL files on your phone (Downloads, Camera, Documents, Pictures, WhatsApp & Internal Storage) right here on Windows — no USB needed.'
          els.phoneExplorerList.innerHTML = `
            <div class="empty-note">
              <strong>How to view ALL your phone files right here on PC (No USB):</strong><br/>
              1. Scan the QR code above on your Android phone and tap <strong>Download Sovira Phone Link (Offline)</strong>.<br/>
              2. Open <strong>Sovira Phone Link</strong> → tap <strong>Allow All Files Access</strong> → enter the 6-digit PIN.<br/>
              3. Every folder on your phone (Downloads, Camera, Documents, Pictures, WhatsApp &amp; Internal Storage) will open here automatically!
            </div>`
        }
      }
    }
  }

  // Emergency Backup & Licence Key Vault
  if (state.lastBackup && els.backupResultText) {
    els.backupResultText.textContent = state.lastBackup.message
  }
  if (state.keyVault && els.winOemKeyText) {
    els.winOemKeyText.textContent = state.keyVault.windowsOemKey || 'Digital Licence'
    const vkeys = state.keyVault.savedKeys || []
    els.vaultKeysList.innerHTML = vkeys.length
      ? vkeys
          .map(
            (k) => `
          <div class="history-row">
            <div class="item-text-col">
              <div class="item-title">${escapeHtml(k.softwareName)}</div>
              <div class="item-sub" style="font-family:Consolas,monospace;">${escapeHtml(k.serialKey)}</div>
            </div>
            <button type="button" class="btn-outline-sm" data-vault-del="${escapeHtml(k.id)}">Remove</button>
          </div>`
          )
          .join('')
      : '<div class="empty-note">No custom software keys saved yet.</div>'
  }

  // Settings & Pairing
  if (config.deviceToken) {
    els.connectedBar.classList.remove('hidden')
    els.pairingSection.classList.add('hidden')
    els.connectedPcName.textContent = config.pcName || identity.hostname
    els.connectedOwner.textContent = `Paired to ${config.ownerEmail || 'Owner'} • Syncs automatically when online`
  } else {
    els.connectedBar.classList.add('hidden')
    els.pairingSection.classList.remove('hidden')
  }

  els.dbPathText.textContent = dbPath || '--'
  els.pendingCountText.textContent =
    pendingSyncCount > 0 ? `${pendingSyncCount} record(s) queued for cloud sync` : 'All records up to date'
  els.lastSyncText.textContent = lastSyncedAt ? fmtTime(lastSyncedAt) : 'Not synced yet (works offline)'
  els.packagedText.textContent = isPackaged ? 'Installed Windows App (.exe)' : 'Development Mode'

  const updateState = state.updateState
  if (updateState) {
    els.appVersionText.textContent = `v${updateState.currentVersion || '1.4.0'}`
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

if (els.boostRamBtn) {
  els.boostRamBtn.addEventListener('click', async () => {
    try {
      const { state } = await window.soviraAgent.boostRam()
      renderState(state)
    } catch (err) {
      window.alert(err?.message || 'Could not boost RAM right now.')
    }
  })
}

if (els.processList) {
  els.processList.addEventListener('click', async (e) => {
    const target = e.target
    if (!(target instanceof HTMLElement)) return
    const procName = target.getAttribute('data-end-proc')
    if (!procName) return
    const pid = Number(target.getAttribute('data-end-pid') || 0)
    const ok = window.confirm(
      `Close all "${procName}" processes to free RAM and CPU? Unsaved work inside ${procName} will not be saved.`
    )
    if (!ok) return
    target.setAttribute('disabled', 'true')
    target.textContent = 'Closing...'
    try {
      const { state } = await window.soviraAgent.endProcess({ processName: procName, pid })
      renderState(state)
    } catch (err) {
      window.alert(err?.message || `Could not close ${procName}.`)
      target.removeAttribute('disabled')
      target.textContent = 'End Task'
    }
  })
}

if (els.startupList) {
  els.startupList.addEventListener('change', async (e) => {
    const target = e.target
    if (!(target instanceof HTMLInputElement)) return
    const name = target.getAttribute('data-startup-toggle')
    if (!name) return
    const desired = target.checked
    target.disabled = true
    try {
      const { state } = await window.soviraAgent.toggleStartupApp({ name, enabled: desired })
      renderState(state)
    } catch (err) {
      target.checked = !desired
      window.alert(err?.message || `Could not update startup setting for "${name}".`)
    } finally {
      target.disabled = false
    }
  })
}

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

if (els.locatePcBtn) {
  els.locatePcBtn.addEventListener('click', async () => {
    renderState(await window.soviraAgent.locatePc())
  })
}

if (els.openMapBtn) {
  els.openMapBtn.addEventListener('click', () => {
    if (latestMapUrl) void window.soviraAgent.openExternalUrl(latestMapUrl)
  })
}

if (els.scanDeletedBtn) {
  els.scanDeletedBtn.addEventListener('click', async () => {
    renderState(await window.soviraAgent.scanDeletedFiles())
  })
}

if (els.captureDnaBtn) {
  els.captureDnaBtn.addEventListener('click', async () => {
    renderState(await window.soviraAgent.capturePcDna())
  })
}

if (els.deletedFilesList) {
  els.deletedFilesList.addEventListener('click', async (event) => {
    const btn = event.target.closest('button[data-restore-path]')
    if (!btn) return
    btn.disabled = true
    btn.textContent = 'Restoring...'
    try {
      const res = await window.soviraAgent.restoreDeletedFile({
        recyclePath: btn.getAttribute('data-restore-path'),
        originalDir: btn.getAttribute('data-restore-dir'),
        name: btn.getAttribute('data-restore-name'),
      })
      if (res && res.state) renderState(res.state)
    } catch (err) {
      btn.disabled = false
      btn.textContent = 'Restore'
      alert(err.message || 'Could not restore file.')
    }
  })
}

if (els.dnaAppsList) {
  els.dnaAppsList.addEventListener('click', async (event) => {
    const btn = event.target.closest('button[data-reinstall-app]')
    if (!btn) return
    const appName = btn.getAttribute('data-reinstall-app')
    if (appName) {
      await window.soviraAgent.reinstallApp(appName)
    }
  })
}

// --- v1.4.0 Event Listeners ---
const openActivateModal = () => {
  els.licenseErrorBox.classList.add('hidden')
  els.licenseSuccessBox.classList.add('hidden')
  els.activateModal.classList.remove('hidden')
}

if (els.openActivateBtn) els.openActivateBtn.addEventListener('click', openActivateModal)
if (els.closeActivateModalBtn) {
  els.closeActivateModalBtn.addEventListener('click', () => els.activateModal.classList.add('hidden'))
}

if (els.submitLicenseBtn) {
  els.submitLicenseBtn.addEventListener('click', async () => {
    const code = els.licenseCodeInput.value.trim()
    els.licenseErrorBox.classList.add('hidden')
    els.licenseSuccessBox.classList.add('hidden')
    if (!code) {
      els.licenseErrorBox.textContent = 'Enter your activation code (e.g. SOV-XXXX-XXXX-XXXX).'
      els.licenseErrorBox.classList.remove('hidden')
      return
    }
    els.submitLicenseBtn.disabled = true
    els.submitLicenseBtn.textContent = 'Activating & Locking to PC...'
    try {
      const res = await window.soviraAgent.activateLicense(code)
      els.licenseSuccessBox.textContent = res.message || 'Lifetime Pro Activated!'
      els.licenseSuccessBox.classList.remove('hidden')
      els.licenseCodeInput.value = ''
      if (res.state) renderState(res.state)
    } catch (err) {
      els.licenseErrorBox.textContent = err.message || 'Activation failed.'
      els.licenseErrorBox.classList.remove('hidden')
    } finally {
      els.submitLicenseBtn.disabled = false
      els.submitLicenseBtn.textContent = 'Activate Lifetime Licence'
    }
  })
}

if (els.buyOnlineBtn) {
  els.buyOnlineBtn.addEventListener('click', () =>
    window.soviraAgent.openExternalUrl('https://www.sovira.com.ng/pc-doctor#pricing')
  )
}
if (els.whatsappReceiptBtn) {
  els.whatsappReceiptBtn.addEventListener('click', () =>
    window.soviraAgent.openExternalUrl(
      'https://wa.me/2348162337303?text=' +
        encodeURIComponent('Hello Sovira Team, I transferred ₦4,000 to 0138909032 for Sovira PC Doctor Lifetime licence. Here is my receipt:')
    )
  )
}

const runGuarded = async (fn) => {
  try {
    const res = await fn()
    if (res && res.state) renderState(res.state)
    else if (res && res.config) renderState(res)
  } catch (err) {
    if (String(err.message || '').includes('trial has ended')) {
      openActivateModal()
    } else {
      alert(err.message || 'Action failed.')
    }
  }
}

if (els.cpuGuardFixBtn) {
  els.cpuGuardFixBtn.addEventListener('click', () => runGuarded(() => window.soviraAgent.boostRam()))
}
if (els.preExamModeBtn) {
  els.preExamModeBtn.addEventListener('click', () => runGuarded(() => window.soviraAgent.runPreExamMode()))
}
if (els.toolsPreExamBtn) {
  els.toolsPreExamBtn.addEventListener('click', () => runGuarded(() => window.soviraAgent.runPreExamMode()))
}
if (els.restoreStartupBtn) {
  els.restoreStartupBtn.addEventListener('click', () => {
    if (window.confirm('Restore all Windows startup programs to their original saved state?')) {
      void runGuarded(() => window.soviraAgent.restoreStartupDefaults())
    }
  })
}
if (els.refreshToolsBtn) {
  els.refreshToolsBtn.addEventListener('click', async () => {
    renderState(await window.soviraAgent.scanBrowsers())
    renderState(await window.soviraAgent.scanBatteryThermal())
    renderState(await window.soviraAgent.scanSecuritySmart())
  })
}
if (els.browserList) {
  els.browserList.addEventListener('click', async (event) => {
    const restartBtn = event.target.closest('button[data-browser-restart]')
    if (restartBtn) {
      const proc = restartBtn.getAttribute('data-browser-restart')
      const exe = restartBtn.getAttribute('data-browser-exe')
      if (window.confirm(`Restart ${proc} cleanly to free RAM? Open tabs will be restored.`)) {
        await runGuarded(() => window.soviraAgent.restartBrowser({ processName: proc, exePath: exe, relaunch: true }))
      }
      return
    }
    const closeBtn = event.target.closest('button[data-browser-close]')
    if (closeBtn) {
      const proc = closeBtn.getAttribute('data-browser-close')
      if (window.confirm(`Close ${proc} completely to free RAM? Make sure unsaved forms are saved.`)) {
        await runGuarded(() => window.soviraAgent.restartBrowser({ processName: proc, relaunch: false }))
      }
    }
  })
}
if (els.scanUpdatesAppsBtn) {
  els.scanUpdatesAppsBtn.addEventListener('click', () => runGuarded(() => window.soviraAgent.scanOutdatedApps()))
}
if (els.upgradeAllAppsBtn) {
  els.upgradeAllAppsBtn.addEventListener('click', () => runGuarded(() => window.soviraAgent.upgradeApp('')))
}
if (els.outdatedAppsList) {
  els.outdatedAppsList.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-upgrade-id]')
    if (!btn) return
    void runGuarded(() => window.soviraAgent.upgradeApp(btn.getAttribute('data-upgrade-id')))
  })
}
if (els.autoCleanSelect) {
  els.autoCleanSelect.addEventListener('change', () =>
    runGuarded(() => window.soviraAgent.setAutoCleanSchedule(els.autoCleanSelect.value))
  )
}
if (els.startWifiBtn) {
  els.startWifiBtn.addEventListener('click', () => runGuarded(() => window.soviraAgent.startWifiTransfer()))
}
if (els.stopWifiBtn) {
  els.stopWifiBtn.addEventListener('click', () => runGuarded(() => window.soviraAgent.stopWifiTransfer()))
}
if (els.pickShareFilesBtn) {
  els.pickShareFilesBtn.addEventListener('click', () => runGuarded(() => window.soviraAgent.pickFilesToShare()))
}
if (els.wifiAdapterSelect) {
  els.wifiAdapterSelect.addEventListener('change', () =>
    runGuarded(() => window.soviraAgent.selectWifiIp(els.wifiAdapterSelect.value))
  )
}
if (els.allowFirewallBtn) {
  els.allowFirewallBtn.addEventListener('click', async () => {
    const res = await window.soviraAgent.allowWifiFirewall()
    alert(res.message || 'Firewall updated.')
  })
}
function renderPhoneBridgeItems() {
  if (!els.phoneExplorerList) return
  if (els.phoneBreadcrumb) {
    els.phoneBreadcrumb.textContent = phoneBridgeSearchMode
      ? `Search results for "${els.phoneExplorerSearch?.value || ''}"`
      : `Internal Storage / ${currentPhonePath || ''}`
  }
  if (els.phoneUpBtn) {
    els.phoneUpBtn.disabled = !currentPhonePath && !phoneBridgeSearchMode
  }
  if (els.phoneFolderTabs) {
    els.phoneFolderTabs.querySelectorAll('button[data-phone-tab]').forEach((b) => {
      b.classList.toggle('active', !phoneBridgeSearchMode && b.getAttribute('data-phone-tab') === currentPhoneTab)
    })
  }
  if (phoneBridgeLoading) {
    els.phoneExplorerCount.textContent = 'Loading...'
    els.phoneExplorerList.innerHTML = '<div class="empty-note">Loading phone folder over Wi-Fi...</div>'
    return
  }
  if (phoneBridgeError) {
    els.phoneExplorerCount.textContent = 'Offline'
    els.phoneExplorerList.innerHTML = `<div class="empty-note" style="color:#be123c;">${escapeHtml(phoneBridgeError)}</div>`
    return
  }
  els.phoneExplorerCount.textContent = `${phoneBridgeItems.length} items`
  if (!phoneBridgeItems.length) {
    els.phoneExplorerList.innerHTML = '<div class="empty-note">This phone folder is empty.</div>'
    return
  }
  els.phoneExplorerList.innerHTML = phoneBridgeItems
    .slice(0, 250)
    .map((item) => {
      if (item.isDir) {
        return `
          <div class="history-row">
            <div class="item-text-col">
              <button type="button" class="folder-link-btn" data-phone-open-dir="${escapeHtml(item.relativePath)}">
                📁 ${escapeHtml(item.name)}
              </button>
              <div class="item-sub">${item.childCount !== undefined ? `${item.childCount} item(s)` : 'Folder'} • ${escapeHtml(item.relativePath)}</div>
            </div>
            <button type="button" class="btn-outline-sm" data-phone-open-dir="${escapeHtml(item.relativePath)}">Open</button>
          </div>`
      }
      const ext = (item.name || '').split('.').pop().toLowerCase()
      const icon = /^(jpg|jpeg|png|gif|webp|heic)$/.test(ext)
        ? '🖼️'
        : /^(mp4|mkv|mov|avi|3gp)$/.test(ext)
        ? '🎬'
        : /^(mp3|wav|m4a|aac|ogg)$/.test(ext)
        ? '🎵'
        : /^(pdf|doc|docx|xls|xlsx|ppt|pptx|txt)$/.test(ext)
        ? '📄'
        : '📦'
      return `
        <div class="history-row">
          <div class="item-text-col">
            <div class="item-title">${icon} ${escapeHtml(item.name)}</div>
            <div class="item-sub">${escapeHtml(item.relativePath)}${
        item.modifiedAt ? ` • ${fmtTime(new Date(item.modifiedAt).toISOString())}` : ''
      }</div>
          </div>
          <span class="item-size">${fmtSize(item.sizeMb)}</span>
          <button
            type="button"
            class="btn-outline-sm"
            data-phone-bridge-dl="${escapeHtml(item.relativePath)}"
            data-phone-bridge-name="${escapeHtml(item.name)}"
          >Save to PC</button>
        </div>`
    })
    .join('')
}

async function loadPhoneBridgeFolder(relPath) {
  phoneBridgeLoading = true
  phoneBridgeError = null
  phoneBridgeSearchMode = false
  currentPhonePath = relPath || ''
  renderPhoneBridgeItems()
  try {
    const res = await window.soviraAgent.browsePhoneBridge(currentPhonePath)
    phoneBridgeItems = res.items || []
    currentPhonePath = res.path || ''
  } catch (err) {
    phoneBridgeError = err?.message || 'Could not load phone folder. Keep Sovira Phone Link open on your phone.'
    phoneBridgeItems = []
  } finally {
    phoneBridgeLoading = false
    renderPhoneBridgeItems()
  }
}

async function runPhoneBridgeSearch() {
  const q = (els.phoneExplorerSearch?.value || '').trim()
  if (!q) {
    await loadPhoneBridgeFolder(currentPhonePath)
    return
  }
  phoneBridgeLoading = true
  phoneBridgeError = null
  phoneBridgeSearchMode = true
  renderPhoneBridgeItems()
  try {
    const res = await window.soviraAgent.searchPhoneBridge({ query: q, path: '' })
    phoneBridgeItems = res.items || []
  } catch (err) {
    phoneBridgeError = err?.message || 'Phone search failed.'
    phoneBridgeItems = []
  } finally {
    phoneBridgeLoading = false
    renderPhoneBridgeItems()
  }
}

if (els.phoneFolderTabs) {
  els.phoneFolderTabs.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-phone-tab]')
    if (!btn) return
    const tab = btn.getAttribute('data-phone-tab')
    currentPhoneTab = tab
    const targetPath = currentPhoneShortcuts[tab] !== undefined ? currentPhoneShortcuts[tab] : tab === 'All Storage' ? '' : tab
    void loadPhoneBridgeFolder(targetPath)
  })
}
if (els.phoneUpBtn) {
  els.phoneUpBtn.addEventListener('click', () => {
    if (phoneBridgeSearchMode) {
      if (els.phoneExplorerSearch) els.phoneExplorerSearch.value = ''
      void loadPhoneBridgeFolder(currentPhonePath)
      return
    }
    const parts = currentPhonePath.split('/').filter(Boolean)
    parts.pop()
    currentPhoneTab = parts.length === 0 ? 'All Storage' : ''
    void loadPhoneBridgeFolder(parts.join('/'))
  })
}
if (els.phoneRefreshBtn) {
  els.phoneRefreshBtn.addEventListener('click', () => void loadPhoneBridgeFolder(currentPhonePath))
}
if (els.phoneSearchBtn) {
  els.phoneSearchBtn.addEventListener('click', () => void runPhoneBridgeSearch())
}
if (els.phoneExplorerSearch) {
  els.phoneExplorerSearch.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      void runPhoneBridgeSearch()
    }
  })
}
if (els.phoneUploadHereBtn) {
  els.phoneUploadHereBtn.addEventListener('click', async () => {
    const targetDir = currentPhonePath || 'Download'
    els.phoneUploadHereBtn.disabled = true
    els.phoneUploadHereBtn.textContent = 'Uploading...'
    try {
      const res = await window.soviraAgent.uploadToPhoneBridge(targetDir)
      if (res && res.ok) {
        await loadPhoneBridgeFolder(targetDir)
      }
    } catch (err) {
      alert(err?.message || 'Upload to phone failed.')
    } finally {
      els.phoneUploadHereBtn.disabled = false
      els.phoneUploadHereBtn.textContent = 'Upload PC File Here'
    }
  })
}
if (els.phoneExplorerList) {
  els.phoneExplorerList.addEventListener('click', async (event) => {
    const openBtn = event.target.closest('[data-phone-open-dir]')
    if (openBtn) {
      const dirPath = openBtn.getAttribute('data-phone-open-dir')
      currentPhoneTab = ''
      void loadPhoneBridgeFolder(dirPath)
      return
    }
    const dlBtn = event.target.closest('button[data-phone-bridge-dl]')
    if (dlBtn) {
      const relPath = dlBtn.getAttribute('data-phone-bridge-dl')
      const fileName = dlBtn.getAttribute('data-phone-bridge-name')
      dlBtn.disabled = true
      dlBtn.textContent = 'Saving...'
      try {
        await window.soviraAgent.downloadFromPhoneBridge({ relativePath: relPath, name: fileName })
        dlBtn.textContent = 'Saved ✓'
      } catch (err) {
        dlBtn.disabled = false
        dlBtn.textContent = 'Save to PC'
        alert(err?.message || 'Failed to save file from phone.')
      }
      return
    }
    const pullBtn = event.target.closest('button[data-pull-phone-file]')
    if (pullBtn) {
      const fileId = pullBtn.getAttribute('data-pull-phone-file')
      if (fileId) void runGuarded(() => window.soviraAgent.pullFileFromPhone(fileId))
    }
  })
}
if (els.openReceivedDirBtn) {
  els.openReceivedDirBtn.addEventListener('click', () => {
    if (latestWifiSaveDir) void window.soviraAgent.openPath(latestWifiSaveDir)
  })
}
if (els.testLockAlarmBtn) {
  els.testLockAlarmBtn.addEventListener('click', () => {
    if (window.confirm('Lock your Windows screen and sound the theft alarm now?')) {
      void runGuarded(() => window.soviraAgent.triggerLockAlarm())
    }
  })
}
if (els.launchWinfrBtn) {
  els.launchWinfrBtn.addEventListener('click', () => {
    if (window.confirm('Launch Microsoft Windows File Recovery (winfr) to scan C: and restore to Desktop\\Sovira-Deep-Recovered?')) {
      void runGuarded(() => window.soviraAgent.launchWinfr({ sourceDrive: 'C:' }))
    }
  })
}
if (els.runEmergencyBackupBtn) {
  els.runEmergencyBackupBtn.addEventListener('click', () => {
    if (window.confirm('Back up your Documents and Desktop folders to Sovira-Emergency-Backup?')) {
      void runGuarded(() => window.soviraAgent.runEmergencyBackup({ folders: ['Documents', 'Desktop'] }))
    }
  })
}
if (els.saveVaultKeyBtn) {
  els.saveVaultKeyBtn.addEventListener('click', async () => {
    const softwareName = els.vaultNameInput.value.trim()
    const serialKey = els.vaultKeyInput.value.trim()
    if (!softwareName || !serialKey) return
    await runGuarded(() => window.soviraAgent.saveVaultKey({ softwareName, serialKey }))
    els.vaultNameInput.value = ''
    els.vaultKeyInput.value = ''
  })
}
if (els.vaultKeysList) {
  els.vaultKeysList.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-vault-del]')
    if (!btn) return
    void runGuarded(() => window.soviraAgent.deleteVaultKey(btn.getAttribute('data-vault-del')))
  })
}

window.soviraAgent.onStateUpdate(renderState)
window.soviraAgent.getState().then(renderState)
