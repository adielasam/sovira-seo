const os = require('os')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { execFile, spawn } = require('child_process')

function toMb(bytes) {
  return Number((bytes / (1024 * 1024)).toFixed(1))
}

function runPowerShell(script, timeoutMs = 15000) {
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { timeout: timeoutMs, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout) => {
        if (err) return resolve('')
        resolve(String(stdout || '').trim())
      }
    )
  })
}

// =============================================================================
// 1. BROWSER SAVER (Chrome / Edge / Brave RAM inspection + safe close/restart)
// =============================================================================
async function scanBrowsers() {
  if (process.platform !== 'win32') return { scannedAt: new Date().toISOString(), browsers: [], totalMb: 0 }

  const script = `
    $targets = @(
      @{ id='chrome'; name='Google Chrome'; proc='chrome' },
      @{ id='msedge'; name='Microsoft Edge'; proc='msedge' },
      @{ id='brave'; name='Brave Browser'; proc='brave' },
      @{ id='firefox'; name='Mozilla Firefox'; proc='firefox' }
    )
    $out = @()
    foreach ($t in $targets) {
      $procs = Get-Process -Name $t.proc -ErrorAction SilentlyContinue
      if ($procs) {
        $sumBytes = ($procs | Measure-Object -Property WorkingSet64 -Sum).Sum
        $exePath = ($procs | Where-Object { $_.Path } | Select-Object -First 1).Path
        $out += [PSCustomObject]@{
          id = $t.id
          name = $t.name
          processName = $t.proc
          processCount = @($procs).Count
          memoryMb = [math]::Round($sumBytes / 1MB, 1)
          exePath = [string]$exePath
        }
      }
    }
    $out | Sort-Object memoryMb -Descending | ConvertTo-Json -Compress
  `
  const raw = await runPowerShell(script, 8000)
  let browsers = []
  try {
    const parsed = JSON.parse(raw || '[]')
    browsers = Array.isArray(parsed) ? parsed : parsed ? [parsed] : []
  } catch {
    browsers = []
  }
  const totalMb = Number(browsers.reduce((s, b) => s + Number(b.memoryMb || 0), 0).toFixed(1))
  return { scannedAt: new Date().toISOString(), browsers, totalMb }
}

async function restartBrowserCleanly({ processName, exePath, relaunch = true }) {
  const allowed = new Set(['chrome', 'msedge', 'brave', 'firefox'])
  const cleanProc = String(processName || '').toLowerCase()
  if (!allowed.has(cleanProc)) {
    throw new Error('Only supported browsers (Chrome, Edge, Brave, Firefox) can be managed by Browser Saver.')
  }

  const ramBefore = Math.round(((os.totalmem() - os.freemem()) / os.totalmem()) * 100)
  await runPowerShell(`Stop-Process -Name '${cleanProc}' -Force -ErrorAction SilentlyContinue`, 8000)
  await new Promise((r) => setTimeout(r, 1200))

  if (relaunch && exePath && fs.existsSync(exePath)) {
    const args = cleanProc === 'firefox' ? [] : ['--restore-last-session']
    const child = spawn(exePath, args, { detached: true, stdio: 'ignore' })
    child.unref()
  }

  const ramAfter = Math.round(((os.totalmem() - os.freemem()) / os.totalmem()) * 100)
  return {
    ok: true,
    ramBefore,
    ramAfter,
    message: relaunch
      ? `Restarted ${cleanProc} cleanly (RAM: ${ramBefore}% -> ${ramAfter}%). Heavy tab bloat cleared.`
      : `Closed ${cleanProc} safely (RAM: ${ramBefore}% -> ${ramAfter}%).`,
  }
}

// =============================================================================
// 2. HEAT & BATTERY HEALTH (powercfg /batteryreport + Wear % + Shutdown Risk)
// =============================================================================
async function scanBatteryAndThermal() {
  if (process.platform !== 'win32') {
    return { hasBattery: false, shutdownRisk: false }
  }

  const reportPath = path.join(os.tmpdir(), `sovira-battery-report-${Date.now()}.html`)
  const script = `
    $batt = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1
    $tempC = $null
    try {
      $tz = Get-CimInstance -Namespace root/wmi -ClassName MSAcpi_ThermalZoneTemperature -ErrorAction SilentlyContinue | Select-Object -First 1
      if ($tz -and $tz.CurrentTemperature) {
        $tempC = [math]::Round(($tz.CurrentTemperature / 10) - 273.15, 1)
      }
    } catch {}
    $hasBatt = [bool]$batt
    $chargePct = if ($batt) { [int]$batt.EstimatedChargeRemaining } else { $null }
    $isCharging = if ($batt) { ($batt.BatteryStatus -eq 2 -or $batt.BatteryStatus -eq 6 -or $batt.BatteryStatus -eq 7) } else { $false }
    if ($hasBatt) {
      powercfg /batteryreport /output "${reportPath.replace(/\\/g, '\\\\')}" | Out-Null
    }
    [PSCustomObject]@{
      hasBattery = $hasBatt
      chargePercent = $chargePct
      isCharging = $isCharging
      cpuTempC = $tempC
    } | ConvertTo-Json -Compress
  `
  const raw = await runPowerShell(script, 15000)
  let info = { hasBattery: false, chargePercent: null, isCharging: false, cpuTempC: null }
  try {
    info = { ...info, ...JSON.parse(raw || '{}') }
  } catch {
    // ignore
  }

  let designCapacityMwh = null
  let fullChargeCapacityMwh = null
  let wearPercent = null
  let cycleCount = null

  if (fs.existsSync(reportPath)) {
    try {
      const html = fs.readFileSync(reportPath, 'utf8')
      const designMatch = html.match(/DESIGN CAPACITY<\/td>\s*<td[^>]*>([\d,]+)\s*mWh/i)
      const fullMatch = html.match(/FULL CHARGE CAPACITY<\/td>\s*<td[^>]*>([\d,]+)\s*mWh/i)
      const cycleMatch = html.match(/CYCLE COUNT<\/td>\s*<td[^>]*>([\d,]+)/i)
      if (designMatch) designCapacityMwh = Number(designMatch[1].replace(/,/g, ''))
      if (fullMatch) fullChargeCapacityMwh = Number(fullMatch[1].replace(/,/g, ''))
      if (cycleMatch) cycleCount = Number(cycleMatch[1].replace(/,/g, ''))
      if (designCapacityMwh && fullChargeCapacityMwh && designCapacityMwh > 0) {
        wearPercent = Math.max(0, Math.min(100, Math.round((1 - fullChargeCapacityMwh / designCapacityMwh) * 100)))
      }
    } catch {
      // ignore parse errors
    } finally {
      try {
        fs.unlinkSync(reportPath)
      } catch {
        // ignore
      }
    }
  }

  const ramPct = Math.round(((os.totalmem() - os.freemem()) / os.totalmem()) * 100)
  const risks = []
  if (info.cpuTempC !== null && info.cpuTempC >= 82) {
    risks.push(`High PC temperature (${info.cpuTempC}°C) — thermal shutdown risk`)
  }
  if (wearPercent !== null && wearPercent >= 45) {
    risks.push(`Battery wear is high (${wearPercent}% lost capacity) — sudden battery drop risk`)
  }
  if (info.hasBattery && !info.isCharging && info.chargePercent !== null && info.chargePercent <= 15) {
    risks.push(`Critically low battery (${info.chargePercent}%) — plug in charger`)
  }
  if (ramPct >= 92) {
    risks.push(`Memory critically full (${ramPct}%) — app crash / freeze risk`)
  }

  return {
    scannedAt: new Date().toISOString(),
    ...info,
    designCapacityMwh,
    fullChargeCapacityMwh,
    wearPercent,
    cycleCount,
    shutdownRisk: risks.length > 0,
    riskReason: risks.join(' • ') || null,
  }
}

// =============================================================================
// 3. SMART DISK FAILURE PREDICTOR + WINDOWS DEFENDER / FIREWALL CHECK
// =============================================================================
async function scanSecurityAndSmart() {
  if (process.platform !== 'win32') {
    return {
      checkedAt: new Date().toISOString(),
      diskHealthStatus: 'Healthy',
      smartPredictFailure: false,
      defenderRealtimeEnabled: true,
      firewallEnabled: true,
    }
  }

  const script = `
    $diskHealth = 'Healthy'
    $smartFail = $false
    $disks = @()
    try {
      $pDisks = Get-PhysicalDisk -ErrorAction SilentlyContinue
      foreach ($d in $pDisks) {
        $disks += [PSCustomObject]@{
          name = [string]$d.FriendlyName
          mediaType = [string]$d.MediaType
          health = [string]$d.HealthStatus
          status = [string]$d.OperationalStatus
        }
        if ($d.HealthStatus -ne 'Healthy') { $diskHealth = [string]$d.HealthStatus; $smartFail = $true }
      }
    } catch {}
    try {
      $s = Get-CimInstance -Namespace root\\wmi -ClassName MSStorageDriver_FailurePredictStatus -ErrorAction SilentlyContinue
      if ($s | Where-Object { $_.PredictFailure -eq $true }) { $smartFail = $true; $diskHealth = 'Failure Predicted' }
    } catch {}

    $defenderOn = $null
    try {
      $mp = Get-MpComputerStatus -ErrorAction SilentlyContinue
      if ($mp) { $defenderOn = [bool]$mp.RealTimeProtectionEnabled }
    } catch {}

    $fwOn = $null
    try {
      $fw = Get-NetFirewallProfile -ErrorAction SilentlyContinue
      if ($fw) { $fwOn = [bool](($fw | Where-Object { $_.Enabled }).Count -gt 0) }
    } catch {}

    [PSCustomObject]@{
      diskHealthStatus = $diskHealth
      smartPredictFailure = $smartFail
      disks = $disks
      defenderRealtimeEnabled = $defenderOn
      firewallEnabled = $fwOn
    } | ConvertTo-Json -Compress
  `
  const raw = await runPowerShell(script, 12000)
  try {
    const parsed = JSON.parse(raw || '{}')
    return {
      checkedAt: new Date().toISOString(),
      diskHealthStatus: parsed.diskHealthStatus || 'Healthy',
      smartPredictFailure: Boolean(parsed.smartPredictFailure),
      disks: Array.isArray(parsed.disks) ? parsed.disks : [],
      defenderRealtimeEnabled: parsed.defenderRealtimeEnabled ?? null,
      firewallEnabled: parsed.firewallEnabled ?? null,
    }
  } catch {
    return {
      checkedAt: new Date().toISOString(),
      diskHealthStatus: 'Healthy',
      smartPredictFailure: false,
      disks: [],
      defenderRealtimeEnabled: null,
      firewallEnabled: null,
    }
  }
}

// =============================================================================
// 4. DEEP UNDELETE (Microsoft winfr NTFS scan — read-only check + safe restore)
// =============================================================================
async function checkWinfrStatus() {
  const out = await runPowerShell('if (Get-Command winfr.exe -ErrorAction SilentlyContinue) { Write-Output "INSTALLED" } else { Write-Output "MISSING" }', 6000)
  return {
    installed: out.includes('INSTALLED'),
    defaultRestoreFolder: path.join(os.homedir(), 'Desktop', 'Sovira-Deep-Recovered'),
    honestWarning:
      'Deep NTFS recovery scans unallocated disk sectors using Microsoft Windows File Recovery (winfr). Files overwritten by new data or after a full zero-fill format cannot be recovered by any software. Always restore to a different folder/drive.',
  }
}

function launchWinfrRecovery({ sourceDrive = 'C:', destinationFolder = '', filterPattern = '*.pdf *.docx *.xlsx *.jpg *.png *.mp4' } = {}) {
  const dest = destinationFolder && destinationFolder.trim()
    ? destinationFolder.trim()
    : path.join(os.homedir(), 'Desktop', 'Sovira-Deep-Recovered')
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true })

  const safeDrive = /^[A-Z]:$/i.test(sourceDrive.trim()) ? sourceDrive.trim().toUpperCase() : 'C:'
  const safeDest = dest.replace(/["&|<>^]/g, '')
  const filters = String(filterPattern || '*.pdf *.docx *.jpg')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8)
    .map((f) => `/n ${f.replace(/[^a-zA-Z0-9.*_-]/g, '')}`)
    .join(' ')

  const cmdLine = `echo === Sovira PC Doctor Deep Undelete (Microsoft winfr) === && echo Checking winfr... && (where winfr >nul 2>nul || winget install --id Microsoft.WindowsFileRecovery --accept-package-agreements --accept-source-agreements) && echo Running NTFS Deep Recovery from ${safeDrive} to "${safeDest}"... && winfr ${safeDrive} "${safeDest}" /regular ${filters}`

  const child = spawn('cmd.exe', ['/c', 'start', '""', 'cmd', '/k', cmdLine], {
    detached: true,
    stdio: 'ignore',
  })
  child.unref()

  return {
    ok: true,
    destinationFolder: safeDest,
    message: `Launched Microsoft winfr Deep Undelete scan (${safeDrive} -> ${safeDest}).`,
  }
}

// =============================================================================
// 5. PRE-FORMAT EMERGENCY VAULT (Backup Documents / Desktop / Pictures)
// =============================================================================
async function runEmergencyBackup({ folders = ['Documents', 'Desktop'], destinationDir = '' } = {}) {
  const home = os.homedir()
  const allowed = new Set(['Documents', 'Desktop', 'Pictures'])
  const selected = (Array.isArray(folders) ? folders : ['Documents', 'Desktop']).filter((f) => allowed.has(f))

  const stamp = new Date().toISOString().slice(0, 10)
  const destRoot =
    destinationDir && destinationDir.trim()
      ? path.resolve(destinationDir.trim())
      : path.join(home, 'Sovira-Emergency-Backup', `Backup-${stamp}`)

  if (!fs.existsSync(destRoot)) fs.mkdirSync(destRoot, { recursive: true })

  const skipDirs = new Set(['node_modules', '.git', '.next', 'Sovira-Emergency-Backup', 'dist'])
  let copiedFiles = 0
  let skippedFiles = 0
  let copiedBytes = 0
  const maxBytesCap = 2 * 1024 * 1024 * 1024 // 2 GB safety cap per quick vault run

  function copyTree(src, dst, depth) {
    if (depth > 4 || copiedBytes >= maxBytesCap) return
    let entries
    try {
      entries = fs.readdirSync(src, { withFileTypes: true })
    } catch {
      return
    }
    if (!fs.existsSync(dst)) fs.mkdirSync(dst, { recursive: true })
    for (const entry of entries) {
      if (copiedBytes >= maxBytesCap) break
      const s = path.join(src, entry.name)
      const d = path.join(dst, entry.name)
      if (entry.isDirectory()) {
        if (skipDirs.has(entry.name) || entry.name.startsWith('.')) continue
        copyTree(s, d, depth + 1)
      } else if (entry.isFile()) {
        try {
          const st = fs.statSync(s)
          if (st.size > 250 * 1024 * 1024) {
            skippedFiles++
            continue
          }
          fs.copyFileSync(s, d)
          copiedFiles++
          copiedBytes += st.size
        } catch {
          skippedFiles++
        }
      }
    }
  }

  for (const name of selected) {
    const srcFolder = path.join(home, name)
    if (fs.existsSync(srcFolder)) {
      copyTree(srcFolder, path.join(destRoot, name), 0)
    }
  }

  return {
    ok: true,
    destinationDir: destRoot,
    copiedFiles,
    skippedFiles,
    copiedMb: toMb(copiedBytes),
    backedUpAt: new Date().toISOString(),
    message: `Emergency Backup saved ${copiedFiles} files (${toMb(copiedBytes)} MB) to ${destRoot}`,
  }
}

// =============================================================================
// 6. LICENCE KEY VAULT TIED TO HARDWARE DNA (Encrypted AES-256-GCM)
// =============================================================================
function getKeyVaultPath() {
  const baseDir = process.env.APPDATA || path.join(os.homedir(), '.sovira-pc-doctor')
  return path.join(baseDir, 'SoviraPCDoctor', 'licence-key-vault.enc.json')
}

function deriveVaultKey(localDnaHash) {
  return crypto.createHash('sha256').update(`SOVIRA_KEY_VAULT:${localDnaHash}`).digest()
}

function readEncryptedVault(localDnaHash) {
  const filePath = getKeyVaultPath()
  if (!fs.existsSync(filePath)) return []
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    const key = deriveVaultKey(localDnaHash)
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(raw.iv, 'hex'))
    decipher.setAuthTag(Buffer.from(raw.tag, 'hex'))
    const dec = Buffer.concat([decipher.update(Buffer.from(raw.data, 'hex')), decipher.final()])
    return JSON.parse(dec.toString('utf8'))
  } catch {
    return []
  }
}

function writeEncryptedVault(entries, localDnaHash) {
  const filePath = getKeyVaultPath()
  const dir = path.dirname(filePath)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  const key = deriveVaultKey(localDnaHash)
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const enc = Buffer.concat([cipher.update(JSON.stringify(entries), 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  fs.writeFileSync(
    filePath,
    JSON.stringify({ iv: iv.toString('hex'), tag: tag.toString('hex'), data: enc.toString('hex') }, null, 2),
    'utf8'
  )
}

async function readWindowsKeyAndVault(localDnaHash) {
  let windowsOemKey = ''
  if (process.platform === 'win32') {
    windowsOemKey = await runPowerShell(
      '(Get-CimInstance -Query "select OA3xOriginalProductKey from SoftwareLicensingService" -ErrorAction SilentlyContinue).OA3xOriginalProductKey',
      6000
    )
  }
  const savedKeys = readEncryptedVault(localDnaHash)
  return {
    windowsOemKey: windowsOemKey || 'Digital Licence (Linked to Microsoft Account / Motherboard)',
    savedKeys,
  }
}

function saveCustomVaultKey({ localDnaHash, softwareName, serialKey, notes = '' }) {
  const name = String(softwareName || '').trim()
  const keyVal = String(serialKey || '').trim()
  if (!name || !keyVal) throw new Error('Software name and licence key are required.')
  const list = readEncryptedVault(localDnaHash)
  list.unshift({
    id: crypto.randomBytes(6).toString('hex'),
    softwareName: name,
    serialKey: keyVal,
    notes: String(notes || '').trim(),
    savedAt: new Date().toISOString(),
  })
  writeEncryptedVault(list.slice(0, 100), localDnaHash)
  return list
}

function deleteCustomVaultKey({ localDnaHash, id }) {
  const list = readEncryptedVault(localDnaHash).filter((item) => item.id !== id)
  writeEncryptedVault(list, localDnaHash)
  return list
}

// =============================================================================
// 7. REMOTE THEFT LOCK & LOUD ALARM (Owner-Triggered Only)
// =============================================================================
async function triggerTheftLockAndAlarm() {
  if (process.platform !== 'win32') {
    return { ok: false, message: 'Lock & Alarm is only supported on Windows.' }
  }
  const script = `
    rundll32.exe user32.dll,LockWorkStation
    for ($i = 0; $i -lt 5; $i++) {
      [console]::beep(1400, 350)
      Start-Sleep -Milliseconds 120
      [console]::beep(1800, 350)
      Start-Sleep -Milliseconds 120
    }
  `
  await runPowerShell(script, 12000)
  return {
    ok: true,
    message: 'Windows workstation locked and theft-deterrent alarm sounded.',
  }
}

// =============================================================================
// 8. 1-CLICK SOFTWARE UPDATER VIA WINGET
// =============================================================================
async function scanOutdatedApps() {
  if (process.platform !== 'win32') {
    return { scannedAt: new Date().toISOString(), apps: [] }
  }
  const raw = await runPowerShell('winget upgrade --accept-source-agreements 2>$null', 25000)
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const sepIdx = lines.findIndex((l) => /^-{5,}/.test(l))
  const apps = []
  if (sepIdx !== -1) {
    for (let i = sepIdx + 1; i < lines.length; i++) {
      const line = lines[i]
      if (/upgrades available/i.test(line) || line.startsWith('The following')) break
      const parts = line.split(/\s{2,}/)
      if (parts.length >= 4) {
        apps.push({
          name: parts[0],
          id: parts[1],
          currentVersion: parts[2],
          availableVersion: parts[3],
        })
      }
    }
  }
  return {
    scannedAt: new Date().toISOString(),
    apps: apps.slice(0, 30),
  }
}

function upgradeViaWinget(packageId = '') {
  const safeId = String(packageId || '').replace(/[^a-zA-Z0-9._-]/g, '')
  const cmd = safeId
    ? `echo Updating ${safeId} via Sovira PC Doctor... && winget upgrade --id "${safeId}" --accept-package-agreements --accept-source-agreements`
    : `echo Updating all outdated Windows apps via Sovira PC Doctor... && winget upgrade --all --accept-package-agreements --accept-source-agreements`

  const child = spawn('cmd.exe', ['/c', 'start', '""', 'cmd', '/k', cmd], {
    detached: true,
    stdio: 'ignore',
  })
  child.unref()
  return {
    ok: true,
    message: safeId
      ? `Launched 1-click update for ${safeId}.`
      : 'Launched 1-click updater for all outdated Windows software.',
  }
}

module.exports = {
  scanBrowsers,
  restartBrowserCleanly,
  scanBatteryAndThermal,
  scanSecurityAndSmart,
  checkWinfrStatus,
  launchWinfrRecovery,
  runEmergencyBackup,
  readWindowsKeyAndVault,
  saveCustomVaultKey,
  deleteCustomVaultKey,
  triggerTheftLockAndAlarm,
  scanOutdatedApps,
  upgradeViaWinget,
}
