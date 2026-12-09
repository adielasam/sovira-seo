const els = {
  pcIdentity: document.getElementById('pcIdentity'),
  connectionPill: document.getElementById('connectionPill'),
  pairingSection: document.getElementById('pairingSection'),
  connectedBar: document.getElementById('connectedBar'),
  connectedPcName: document.getElementById('connectedPcName'),
  connectedOwner: document.getElementById('connectedOwner'),
  codeInput: document.getElementById('codeInput'),
  serverInput: document.getElementById('serverInput'),
  pairError: document.getElementById('pairError'),
  pairBtn: document.getElementById('pairBtn'),
  unpairBtn: document.getElementById('unpairBtn'),
  scoreArc: document.getElementById('scoreArc'),
  scoreValue: document.getElementById('scoreValue'),
  scoreStatusBadge: document.getElementById('scoreStatusBadge'),
  scanMeta: document.getElementById('scanMeta'),
  issuesBox: document.getElementById('issuesBox'),
  scanNowBtn: document.getElementById('scanNowBtn'),
  cleanJunkBtn: document.getElementById('cleanJunkBtn'),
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
  activityList: document.getElementById('activityList'),
  autoStartToggle: document.getElementById('autoStartToggle'),
  reclaimBadge: document.getElementById('reclaimBadge'),
  deepScanBtn: document.getElementById('deepScanBtn'),
  storageResults: document.getElementById('storageResults'),
  junkCheckList: document.getElementById('junkCheckList'),
  dupSection: document.getElementById('dupSection'),
  dupCheckList: document.getElementById('dupCheckList'),
  selectAllDupsBtn: document.getElementById('selectAllDupsBtn'),
  approveCleanBtn: document.getElementById('approveCleanBtn'),
}

let lastRenderedReportAt = null

const CIRCUMFERENCE = 2 * Math.PI * 64 // 402.12

function formatTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function renderState(state) {
  if (!state) return
  const { config, identity, metrics, storageReport, scanning, deepScanning, cleaning, syncStatus, activityLog } = state

  els.pcIdentity.textContent = `${identity.hostname} • ${identity.osVersion}`

  if (!els.serverInput.value && config.serverUrl) {
    els.serverInput.value = config.serverUrl
  }

  const isPaired = Boolean(config.deviceToken)
  if (isPaired) {
    els.pairingSection.classList.add('hidden')
    els.connectedBar.classList.remove('hidden')
    els.connectedPcName.textContent = config.pcName || identity.hostname
    els.connectedOwner.textContent = `Paired to ${config.ownerEmail || 'Owner'} • Syncs every 60s`

    if (syncStatus === 'offline') {
      els.connectionPill.textContent = 'Server Offline'
      els.connectionPill.className = 'pill pill-offline'
    } else {
      els.connectionPill.textContent = 'Connected'
      els.connectionPill.className = 'pill pill-online'
    }
  } else {
    els.pairingSection.classList.remove('hidden')
    els.connectedBar.classList.add('hidden')
    els.connectionPill.textContent = 'Not Paired'
    els.connectionPill.className = 'pill pill-locked'
  }

  if (els.autoStartToggle) {
    els.autoStartToggle.checked = config.autoStart !== false
  }

  // Buttons state
  els.scanNowBtn.disabled = scanning || deepScanning || cleaning
  els.scanNowBtn.textContent = scanning ? 'Scanning...' : 'Scan Now'
  els.cleanJunkBtn.disabled = scanning || deepScanning || cleaning
  els.cleanJunkBtn.textContent = cleaning
    ? 'Cleaning...'
    : metrics
    ? `Clean Junk (${metrics.tempFilesMb} MB)`
    : 'Clean Junk'
  if (els.deepScanBtn) {
    els.deepScanBtn.disabled = deepScanning || cleaning
    els.deepScanBtn.textContent = deepScanning
      ? 'Scanning Caches & Duplicates...'
      : storageReport
      ? 'Re-Scan Useless & Duplicate Files'
      : 'Deep Scan Useless & Duplicate Files'
  }
  if (els.approveCleanBtn) {
    els.approveCleanBtn.disabled = cleaning || deepScanning
  }

  // Deep Storage & Duplicate Report
  if (storageReport && els.storageResults) {
    const fmtSize = (mb) => (mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb} MB`)
    els.reclaimBadge.textContent = `${fmtSize(storageReport.totalReclaimableMb)} reclaimable`
    els.reclaimBadge.className = 'pill pill-online'
    els.storageResults.classList.remove('hidden')

    if (lastRenderedReportAt !== storageReport.scannedAt) {
      lastRenderedReportAt = storageReport.scannedAt
      els.junkCheckList.innerHTML = storageReport.junkCategories
        .map(
          (c) => `
          <label class="check-item">
            <input type="checkbox" data-cat="${c.id}" ${c.safeAutoSelect && c.sizeMb > 0 ? 'checked' : ''} />
            <span class="item-meta">${c.label}</span>
            <span class="item-size">${fmtSize(c.sizeMb)}</span>
          </label>`
        )
        .join('')

      const dupItems = (storageReport.duplicateGroups || []).flatMap((g) =>
        g.duplicates.map((d) => ({ ...d, keepName: g.name }))
      )
      const oldInstItems = storageReport.oldInstallers || []
      const removableFiles = [
        ...dupItems.map((d) => ({ label: `Duplicate: ${d.name}`, path: d.path, sizeMb: d.sizeMb })),
        ...oldInstItems.map((f) => ({ label: `Old Setup: ${f.name}`, path: f.path, sizeMb: f.sizeMb })),
      ]

      if (removableFiles.length > 0) {
        els.dupSection.classList.remove('hidden')
        els.dupCheckList.innerHTML = removableFiles
          .map(
            (f) => `
            <label class="check-item" title="${f.path.replace(/"/g, '&quot;')}">
              <input type="checkbox" data-file="${f.path.replace(/"/g, '&quot;')}" />
              <span class="item-meta">${f.label}</span>
              <span class="item-size">${fmtSize(f.sizeMb)}</span>
            </label>`
          )
          .join('')
      } else {
        els.dupSection.classList.add('hidden')
      }
    }
  }

  // Metrics & Health Score Ring
  if (metrics) {
    const score = Math.max(0, Math.min(100, Math.round(metrics.healthScore)))
    els.scoreValue.textContent = String(score)
    els.scoreArc.style.strokeDasharray = String(CIRCUMFERENCE)
    els.scoreArc.style.strokeDashoffset = String(CIRCUMFERENCE - (score / 100) * CIRCUMFERENCE)

    if (score >= 80) {
      els.scoreArc.style.stroke = '#10b981'
      els.scoreStatusBadge.style.color = '#34d399'
      els.scoreStatusBadge.textContent = 'Healthy • Ready'
    } else if (score >= 55) {
      els.scoreArc.style.stroke = '#f59e0b'
      els.scoreStatusBadge.style.color = '#fbbf24'
      els.scoreStatusBadge.textContent = 'Needs Tune-Up'
    } else {
      els.scoreArc.style.stroke = '#f43f5e'
      els.scoreStatusBadge.style.color = '#fda4af'
      els.scoreStatusBadge.textContent = 'Critical — Action Needed'
    }

    els.scanMeta.textContent = `Last scan: ${formatTime(metrics.scannedAt)} • Auto-scans every 60s`

    if (metrics.issues && metrics.issues.length > 0) {
      els.issuesBox.classList.remove('hidden')
      els.issuesBox.innerHTML = metrics.issues.map((item) => `<div>• ${item}</div>`).join('')
    } else {
      els.issuesBox.classList.add('hidden')
    }

    els.cpuVal.textContent = `${metrics.cpuUsagePercent}%`
    els.cpuSub.textContent = `${metrics.cpuCores || 0} CPU cores`
    els.ramVal.textContent = `${metrics.ramUsagePercent}%`
    els.ramSub.textContent = `${metrics.ramUsedGb} / ${metrics.ramTotalGb} GB`
    els.diskVal.textContent = `${metrics.diskFreeGb} GB`
    els.diskSub.textContent = `Free (${metrics.diskUsagePercent}% used)`
    els.tempVal.textContent = `${metrics.tempFilesMb} MB`
    els.tempSub.textContent = `${metrics.tempFilesCount.toLocaleString()} temp files`

    els.startupCount.textContent = `${metrics.startupAppsCount} apps`
    els.startupList.innerHTML =
      metrics.startupApps && metrics.startupApps.length > 0
        ? metrics.startupApps.slice(0, 12).map((app) => `<span class="chip">${app}</span>`).join('')
        : '<span class="muted-xs">No startup apps detected</span>'
  }

  // Activity Log
  els.activityList.innerHTML =
    activityLog && activityLog.length > 0
      ? activityLog
          .map(
            (entry) =>
              `<li><span>${entry.text}</span><span class="muted-xs">${formatTime(entry.time)}</span></li>`
          )
          .join('')
      : '<li class="muted-xs">Agent running silently in background...</li>'
}

// Auto-format pairing code as XXX-XXX while typing
els.codeInput.addEventListener('input', () => {
  const clean = els.codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
  els.codeInput.value = clean.length > 3 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean
})

els.pairBtn.addEventListener('click', async () => {
  const code = els.codeInput.value.trim()
  const serverUrl = els.serverInput.value.trim()
  els.pairError.classList.add('hidden')
  if (!code) {
    els.pairError.textContent = 'Please enter the 6-character pairing code from your iPhone dashboard.'
    els.pairError.classList.remove('hidden')
    return
  }

  els.pairBtn.disabled = true
  els.pairBtn.textContent = 'Verifying Code...'
  try {
    const newState = await window.soviraAgent.pair({ code, serverUrl })
    els.codeInput.value = ''
    renderState(newState)
  } catch (err) {
    els.pairError.textContent = err.message || 'Could not pair with server.'
    els.pairError.classList.remove('hidden')
  } finally {
    els.pairBtn.disabled = false
    els.pairBtn.textContent = 'Connect PC to My Account'
  }
})

els.unpairBtn.addEventListener('click', async () => {
  const newState = await window.soviraAgent.unpair()
  renderState(newState)
})

els.scanNowBtn.addEventListener('click', async () => {
  const newState = await window.soviraAgent.scanNow()
  renderState(newState)
})

els.cleanJunkBtn.addEventListener('click', async () => {
  const { state: newState } = await window.soviraAgent.cleanJunk()
  renderState(newState)
})

if (els.autoStartToggle) {
  els.autoStartToggle.addEventListener('change', async () => {
    const newState = await window.soviraAgent.setAutoStart(els.autoStartToggle.checked)
    renderState(newState)
  })
}

if (els.deepScanBtn) {
  els.deepScanBtn.addEventListener('click', async () => {
    const newState = await window.soviraAgent.deepStorageScan()
    renderState(newState)
  })
}

if (els.selectAllDupsBtn) {
  els.selectAllDupsBtn.addEventListener('click', () => {
    els.dupCheckList.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.checked = true
    })
  })
}

if (els.approveCleanBtn) {
  els.approveCleanBtn.addEventListener('click', async () => {
    const categories = Array.from(els.junkCheckList.querySelectorAll('input[data-cat]:checked')).map(
      (el) => el.getAttribute('data-cat')
    )
    const filePaths = Array.from(els.dupCheckList.querySelectorAll('input[data-file]:checked')).map(
      (el) => el.getAttribute('data-file')
    )
    if (categories.length === 0 && filePaths.length === 0) return
    const ok = window.confirm(
      `Remove ${categories.length} junk categories and ${filePaths.length} selected files? Original files are kept safe.`
    )
    if (!ok) return
    const { state: newState } = await window.soviraAgent.cleanApproved({ categories, filePaths })
    renderState(newState)
  })
}

window.soviraAgent.onStateUpdate(renderState)
window.soviraAgent.getState().then(renderState)
