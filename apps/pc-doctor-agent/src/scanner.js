const os = require('os')
const fs = require('fs')
const path = require('path')
const { execFile } = require('child_process')
const { getBrowserCacheDirs, getAppCacheDirs, getCrashDumpDirs, measureRecycleBin } = require('./storageDoctor')

const PROTECTED_PROCESS_NAMES = new Set([
  'system',
  'idle',
  'registry',
  'smss',
  'csrss',
  'wininit',
  'winlogon',
  'services',
  'lsass',
  'svchost',
  'dwm',
  'explorer',
  'fontdrvhost',
  'sihost',
  'ctfmon',
  'taskhostw',
  'runtimebroker',
  'searchhost',
  'startmenuexperiencehost',
  'shellexperiencehost',
  'securityhealthservice',
  'msmpeng',
  'nissrv',
  'audiodg',
  'spoolsv',
  'memory compression',
  'wudfhost',
  'dashost',
  'conhost',
  'winmgmt',
  'wmiprvse',
  'dllhost',
  'sovira pc doctor',
  'electron',
])

function runPowerShell(script, timeoutMs = 8000) {
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { timeout: timeoutMs, windowsHide: true },
      (err, stdout) => {
        if (err) return resolve('')
        resolve(String(stdout || '').trim())
      }
    )
  })
}

// 1. Real CPU % sampled across 700ms after a brief 150ms settle delay (BEFORE spawning PowerShell)
function measureCpuPercent() {
  return new Promise((resolve) => {
    setTimeout(() => {
      const start = os.cpus()
      setTimeout(() => {
        const end = os.cpus()
        let idleDelta = 0
        let totalDelta = 0
        for (let i = 0; i < start.length; i++) {
          const s = start[i].times
          const e = end[i].times
          const sTotal = s.user + s.nice + s.sys + s.idle + s.irq
          const eTotal = e.user + e.nice + e.sys + e.idle + e.irq
          idleDelta += e.idle - s.idle
          totalDelta += eTotal - sTotal
        }
        if (totalDelta <= 0) return resolve(0)
        const usage = Math.round(((totalDelta - idleDelta) / totalDelta) * 100)
        resolve(Math.max(0, Math.min(100, usage)))
      }, 700)
    }, 150)
  })
}

// 2. Real RAM stats
function measureRam() {
  const totalBytes = os.totalmem()
  const freeBytes = os.freemem()
  const usedBytes = Math.max(0, totalBytes - freeBytes)
  const totalGb = Number((totalBytes / 1024 ** 3).toFixed(1))
  const usedGb = Number((usedBytes / 1024 ** 3).toFixed(1))
  const usagePercent = Math.round((usedBytes / totalBytes) * 100)
  return { ramTotalGb: totalGb, ramUsedGb: usedGb, ramUsagePercent: usagePercent }
}

// 3. Real Windows System Drive (C:) Disk Space
async function measureDisk() {
  if (process.platform !== 'win32') {
    return { diskTotalGb: 0, diskFreeGb: 0, diskUsagePercent: 0 }
  }
  const out = await runPowerShell(
    "$d = Get-CimInstance Win32_LogicalDisk -Filter \"DeviceID='C:'\" | Select-Object Size, FreeSpace; if ($d) { Write-Output \"$($d.Size),$($d.FreeSpace)\" }"
  )
  const parts = out.split(',').map((n) => Number(n.trim()))
  if (parts.length === 2 && parts[0] > 0) {
    const [totalBytes, freeBytes] = parts
    const usedBytes = Math.max(0, totalBytes - freeBytes)
    return {
      diskTotalGb: Number((totalBytes / 1024 ** 3).toFixed(1)),
      diskFreeGb: Number((freeBytes / 1024 ** 3).toFixed(1)),
      diskUsagePercent: Math.round((usedBytes / totalBytes) * 100),
    }
  }
  return { diskTotalGb: 0, diskFreeGb: 0, diskUsagePercent: 0 }
}

// 4. Real Windows Startup Apps (Registry Run keys + StartupApproved status + User Startup folder)
async function measureStartupApps() {
  if (process.platform !== 'win32') {
    return { startupAppsCount: 0, startupApps: [], startupItems: [] }
  }
  const script = `
    $items = @()
    $ignoreProps = @('PSPath','PSParentPath','PSChildName','PSDrive','PSProvider')
    $approvedKey = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run'
    $approvedProps = $null
    if (Test-Path $approvedKey) {
      $approvedProps = Get-ItemProperty $approvedKey -ErrorAction SilentlyContinue
    }

    $hkcuKey = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'
    if (Test-Path $hkcuKey) {
      $props = (Get-ItemProperty $hkcuKey).PSObject.Properties | Where-Object { $_.Name -notin $ignoreProps }
      foreach ($p in $props) {
        $enabled = $true
        if ($approvedProps -and ($approvedProps.PSObject.Properties.Name -contains $p.Name)) {
          $bytes = $approvedProps.($p.Name)
          if ($bytes -is [byte[]] -and $bytes.Length -gt 0 -and (($bytes[0] -band 1) -eq 1)) {
            $enabled = $false
          }
        }
        $items += [PSCustomObject]@{
          name = [string]$p.Name
          location = 'HKCU'
          command = [string]$p.Value
          enabled = $enabled
        }
      }
    }

    $hklmKey = 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'
    if (Test-Path $hklmKey) {
      $props = (Get-ItemProperty $hklmKey).PSObject.Properties | Where-Object { $_.Name -notin $ignoreProps }
      foreach ($p in $props) {
        $items += [PSCustomObject]@{
          name = [string]$p.Name
          location = 'HKLM'
          command = [string]$p.Value
          enabled = $true
        }
      }
    }

    $startupFolder = [Environment]::GetFolderPath('Startup')
    if (Test-Path $startupFolder) {
      Get-ChildItem $startupFolder -File -ErrorAction SilentlyContinue | ForEach-Object {
        $items += [PSCustomObject]@{
          name = [string]$_.BaseName
          location = 'StartupFolder'
          command = [string]$_.FullName
          enabled = $true
        }
      }
    }

    $items | Select-Object -First 30 | ConvertTo-Json -Compress
  `
  const out = await runPowerShell(script, 8000)
  if (!out) return { startupAppsCount: 0, startupApps: [], startupItems: [] }
  try {
    const parsed = JSON.parse(out)
    const rawList = Array.isArray(parsed) ? parsed : parsed && typeof parsed === 'object' ? [parsed] : []
    const startupItems = rawList
      .filter((item) => item && item.name)
      .slice(0, 30)
      .map((item) => {
        const name = String(item.name)
        const location = item.location === 'HKCU' || item.location === 'HKLM' ? item.location : 'StartupFolder'
        const enabled = item.enabled !== false
        const manageable = location === 'HKCU' && !/sovira/i.test(name)
        return {
          name,
          location,
          command: String(item.command || ''),
          enabled,
          manageable,
        }
      })

    const enabledNames = Array.from(
      new Set(startupItems.filter((item) => item.enabled).map((item) => item.name))
    )

    return {
      startupAppsCount: enabledNames.length,
      startupApps: enabledNames.slice(0, 30),
      startupItems,
    }
  } catch {
    return { startupAppsCount: 0, startupApps: [], startupItems: [] }
  }
}

// 4b. Top Running Windows Processes by RAM Working Set
async function getTopRunningProcesses() {
  if (process.platform !== 'win32') return []
  const script = `
    Get-Process -ErrorAction SilentlyContinue |
      Group-Object ProcessName |
      ForEach-Object {
        $wsSum = ($_.Group | Measure-Object -Property WorkingSet64 -Sum).Sum
        $cpuSum = ($_.Group | Measure-Object -Property CPU -Sum).Sum
        $topProc = $_.Group | Sort-Object WorkingSet64 -Descending | Select-Object -First 1
        [PSCustomObject]@{
          name = [string]$_.Name
          pid = [int]$topProc.Id
          memoryMb = [math]::Round(($wsSum / 1MB), 1)
          instances = [int]$_.Count
          cpuSec = if ($null -ne $cpuSum) { [math]::Round($cpuSum, 1) } else { 0 }
        }
      } |
      Sort-Object memoryMb -Descending |
      Select-Object -First 12 |
      ConvertTo-Json -Compress
  `
  const out = await runPowerShell(script, 5000)
  if (!out) return []
  try {
    const parsed = JSON.parse(out)
    const list = Array.isArray(parsed) ? parsed : parsed && typeof parsed === 'object' ? [parsed] : []
    return list
      .filter((p) => p && p.name)
      .map((p) => {
        const name = String(p.name)
        const pid = Number(p.pid || 0)
        const isProtected =
          PROTECTED_PROCESS_NAMES.has(name.toLowerCase()) ||
          pid <= 4 ||
          pid === process.pid ||
          pid === process.ppid
        return {
          name,
          pid,
          memoryMb: Number(p.memoryMb || 0),
          instances: Number(p.instances || 1),
          cpuSec: Number(p.cpuSec || 0),
          protected: isProtected,
        }
      })
  } catch {
    return []
  }
}

// 5. Real Directory Junk Scanner (depth 5 matches actions.js cleanup cleanly)
function scanDirectoryStats(dirPath, maxEntries = 6000, maxDepth = 5) {
  let fileCount = 0
  let totalBytes = 0
  let visited = 0

  function walk(currentDir, depth) {
    if (depth > maxDepth || visited >= maxEntries) return
    let entries
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (visited >= maxEntries) break
      visited++
      const full = path.join(currentDir, entry.name)
      try {
        if (entry.isDirectory()) {
          walk(full, depth + 1)
        } else if (entry.isFile()) {
          const stat = fs.statSync(full)
          fileCount++
          totalBytes += stat.size
        }
      } catch {
        // Ignore locked system files
      }
    }
  }

  if (dirPath && fs.existsSync(dirPath)) {
    walk(dirPath, 0)
  }

  return { fileCount, totalBytes }
}

async function measureQuickReclaimableJunk() {
  const temp = scanDirectoryStats(os.tmpdir(), 6000, 5)
  let extraBytes = 0
  let extraFiles = 0

  for (const dir of [...getBrowserCacheDirs(), ...getAppCacheDirs(), ...getCrashDumpDirs()]) {
    const st = scanDirectoryStats(dir, 2500, 4)
    extraBytes += st.totalBytes
    extraFiles += st.fileCount
  }

  const rb = await measureRecycleBin()
  extraBytes += rb.bytes
  extraFiles += rb.files

  const tempFilesMb = Number((temp.totalBytes / 1024 ** 2).toFixed(1))
  const reclaimableJunkMb = Number(((temp.totalBytes + extraBytes) / 1024 ** 2).toFixed(1))

  return {
    tempFilesCount: temp.fileCount,
    tempFilesMb,
    reclaimableJunkCount: temp.fileCount + extraFiles,
    reclaimableJunkMb,
  }
}

// 6. Smooth Proportional Health Score Formula (0 - 100)
// Reflects real improvements immediately when junk, caches, or duplicate files are permanently deleted.
function computeHealthScore({
  cpuUsagePercent,
  ramUsagePercent,
  diskUsagePercent,
  diskFreeGb,
  startupAppsCount,
  reclaimableTotalMb,
}) {
  let score = 100
  const issues = []

  // CPU load (up to -18)
  const cpuPenalty = Math.round(Math.max(0, (cpuUsagePercent - 35) / 65) * 18)
  score -= cpuPenalty
  if (cpuUsagePercent >= 90) {
    issues.push(`Very high CPU load (${cpuUsagePercent}%)`)
  } else if (cpuUsagePercent >= 75) {
    issues.push(`Elevated CPU load (${cpuUsagePercent}%)`)
  }

  // RAM pressure (up to -22)
  const ramPenalty = Math.round(Math.max(0, (ramUsagePercent - 45) / 55) * 22)
  score -= ramPenalty
  if (ramUsagePercent >= 90) {
    issues.push(`RAM critically full (${ramUsagePercent}% used)`)
  } else if (ramUsagePercent >= 80) {
    issues.push(`High RAM usage (${ramUsagePercent}% used)`)
  }

  // Disk space fullness (up to -30)
  let diskPenalty = Math.round(Math.max(0, (diskUsagePercent - 45) / 55) * 30)
  if (diskFreeGb > 0 && diskFreeGb < 10) diskPenalty = Math.max(diskPenalty, 26)
  else if (diskFreeGb > 0 && diskFreeGb < 25) diskPenalty = Math.max(diskPenalty, 16)
  score -= diskPenalty

  if (diskUsagePercent >= 92 || (diskFreeGb > 0 && diskFreeGb < 10)) {
    issues.push(`Critically low disk space (${diskFreeGb} GB free)`)
  } else if (diskUsagePercent >= 82 || (diskFreeGb > 0 && diskFreeGb < 25)) {
    issues.push(`Disk getting full (${diskUsagePercent}% used, ${diskFreeGb} GB free)`)
  }

  // Reclaimable junk, caches & duplicates (up to -20)
  let junkPenalty = 0
  if (reclaimableTotalMb >= 1500) {
    junkPenalty = 20
  } else if (reclaimableTotalMb > 5) {
    const ratio =
      (Math.log10(reclaimableTotalMb) - Math.log10(5)) / (Math.log10(1500) - Math.log10(5))
    junkPenalty = Math.round(Math.max(0, Math.min(1, ratio)) * 20)
  }
  score -= junkPenalty

  if (reclaimableTotalMb >= 300) {
    issues.push(`${reclaimableTotalMb} MB of reclaimable junk/duplicates — run Clean Junk to boost health`)
  } else if (reclaimableTotalMb >= 50) {
    issues.push(`${reclaimableTotalMb} MB of temporary & cache files can be cleaned`)
  }

  // Startup apps bloat (up to -10)
  const startupPenalty =
    startupAppsCount <= 3 ? 0 : Math.min(10, Math.round(((startupAppsCount - 3) / 15) * 10))
  score -= startupPenalty
  if (startupAppsCount >= 12) {
    issues.push(`${startupAppsCount} startup apps slowing Windows boot time`)
  } else if (startupAppsCount >= 8) {
    issues.push(`${startupAppsCount} apps launching automatically at startup`)
  }

  const finalScore = Math.max(0, Math.min(100, Math.round(score)))
  const healthStatus = finalScore >= 80 ? 'Healthy' : finalScore >= 55 ? 'Fair' : 'Critical'

  return { healthScore: finalScore, healthStatus, issues }
}

async function runSystemScan(storageReport = null) {
  // Measure CPU FIRST while idle — spawning 3 PowerShell commands simultaneously causes a false 99% spike!
  const cpuUsagePercent = await measureCpuPercent()
  const ram = measureRam()

  const [disk, startup, junk, topProcesses] = await Promise.all([
    measureDisk(),
    measureStartupApps(),
    measureQuickReclaimableJunk(),
    getTopRunningProcesses(),
  ])

  const reclaimableTotalMb =
    storageReport && typeof storageReport.totalReclaimableMb === 'number'
      ? Math.max(junk.reclaimableJunkMb, storageReport.totalReclaimableMb)
      : junk.reclaimableJunkMb

  const { healthScore, healthStatus, issues } = computeHealthScore({
    cpuUsagePercent,
    ramUsagePercent: ram.ramUsagePercent,
    diskUsagePercent: disk.diskUsagePercent,
    diskFreeGb: disk.diskFreeGb,
    startupAppsCount: startup.startupAppsCount,
    reclaimableTotalMb,
  })

  return {
    healthScore,
    healthStatus,
    issues,
    cpuUsagePercent,
    cpuCores: os.cpus().length,
    ...ram,
    ...disk,
    ...startup,
    ...junk,
    topProcesses,
    reclaimableTotalMb,
    scannedAt: new Date().toISOString(),
  }
}

function getSystemIdentity() {
  const cpus = os.cpus()
  return {
    hostname: os.hostname(),
    osVersion: `${os.type()} ${os.release()} (${os.arch()})`,
    cpuModel: cpus[0]?.model?.trim() || 'Windows Processor',
    totalRamGb: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
  }
}

module.exports = {
  PROTECTED_PROCESS_NAMES,
  measureRam,
  measureStartupApps,
  getTopRunningProcesses,
  computeHealthScore,
  runSystemScan,
  getSystemIdentity,
}
