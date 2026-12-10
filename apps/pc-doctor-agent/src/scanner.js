const os = require('os')
const fs = require('fs')
const path = require('path')
const { execFile } = require('child_process')
const { getBrowserCacheDirs, getAppCacheDirs, getCrashDumpDirs, measureRecycleBin } = require('./storageDoctor')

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

// 1. Real CPU % sampled across 350ms
function measureCpuPercent() {
  return new Promise((resolve) => {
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
    }, 350)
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

// 4. Real Windows Startup Apps (Registry Run keys + User Startup folder)
async function measureStartupApps() {
  if (process.platform !== 'win32') return { startupAppsCount: 0, startupApps: [] }
  const script = `
    $apps = @()
    foreach ($key in @('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run')) {
      if (Test-Path $key) {
        $props = (Get-ItemProperty $key).PSObject.Properties | Where-Object { $_.Name -notin @('PSPath','PSParentPath','PSChildName','PSDrive','PSProvider') }
        foreach ($p in $props) { $apps += $p.Name }
      }
    }
    $startupFolder = [Environment]::GetFolderPath('Startup')
    if (Test-Path $startupFolder) {
      Get-ChildItem $startupFolder -File -ErrorAction SilentlyContinue | ForEach-Object { $apps += $_.BaseName }
    }
    $apps | Select-Object -Unique | ConvertTo-Json -Compress
  `
  const out = await runPowerShell(script, 8000)
  if (!out) return { startupAppsCount: 0, startupApps: [] }
  try {
    const parsed = JSON.parse(out)
    const list = Array.isArray(parsed) ? parsed : typeof parsed === 'string' ? [parsed] : []
    return {
      startupAppsCount: list.length,
      startupApps: list.slice(0, 30),
    }
  } catch {
    return { startupAppsCount: 0, startupApps: [] }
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
  const [cpuUsagePercent, disk, startup, junk] = await Promise.all([
    measureCpuPercent(),
    measureDisk(),
    measureStartupApps(),
    measureQuickReclaimableJunk(),
  ])
  const ram = measureRam()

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
  computeHealthScore,
  runSystemScan,
  getSystemIdentity,
}
