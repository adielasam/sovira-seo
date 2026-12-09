const os = require('os')
const fs = require('fs')
const path = require('path')
const { execFile } = require('child_process')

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

// 5. Real Temp Files scanner (safe shallow/bounded walk so 60s scan stays instant)
function scanTempDirectory(dirPath, maxEntries = 4000) {
  let fileCount = 0
  let totalBytes = 0
  let visited = 0

  function walk(currentDir, depth) {
    if (depth > 3 || visited >= maxEntries) return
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

  walk(dirPath, 0)
  return {
    tempFilesCount: fileCount,
    tempFilesMb: Number((totalBytes / 1024 ** 2).toFixed(1)),
  }
}

// 6. Health Score Formula (0 - 100)
function computeHealthScore({
  cpuUsagePercent,
  ramUsagePercent,
  diskUsagePercent,
  diskFreeGb,
  startupAppsCount,
  tempFilesMb,
}) {
  let score = 100
  const issues = []

  // CPU deductions (up to -20)
  if (cpuUsagePercent >= 90) {
    score -= 20
    issues.push(`Very high CPU load (${cpuUsagePercent}%)`)
  } else if (cpuUsagePercent >= 75) {
    score -= 10
    issues.push(`Elevated CPU load (${cpuUsagePercent}%)`)
  } else if (cpuUsagePercent >= 60) {
    score -= 5
  }

  // RAM deductions (up to -25)
  if (ramUsagePercent >= 90) {
    score -= 25
    issues.push(`RAM critically full (${ramUsagePercent}% used)`)
  } else if (ramUsagePercent >= 80) {
    score -= 14
    issues.push(`High RAM usage (${ramUsagePercent}% used)`)
  } else if (ramUsagePercent >= 70) {
    score -= 6
  }

  // Disk deductions (up to -30)
  if (diskUsagePercent >= 92 || (diskFreeGb > 0 && diskFreeGb < 10)) {
    score -= 30
    issues.push(`Critically low disk space (${diskFreeGb} GB free)`)
  } else if (diskUsagePercent >= 82 || (diskFreeGb > 0 && diskFreeGb < 25)) {
    score -= 15
    issues.push(`Disk getting full (${diskUsagePercent}% used)`)
  } else if (diskUsagePercent >= 75) {
    score -= 6
  }

  // Startup apps deductions (up to -12)
  if (startupAppsCount >= 16) {
    score -= 12
    issues.push(`${startupAppsCount} startup apps slowing boot time`)
  } else if (startupAppsCount >= 10) {
    score -= 7
    issues.push(`${startupAppsCount} apps launching at Windows startup`)
  } else if (startupAppsCount >= 6) {
    score -= 3
  }

  // Temp files junk deductions (up to -13)
  if (tempFilesMb >= 1000) {
    score -= 13
    issues.push(`${tempFilesMb} MB of temporary junk files can be cleaned`)
  } else if (tempFilesMb >= 300) {
    score -= 7
    issues.push(`${tempFilesMb} MB of temp files detected — tap Clean Junk`)
  } else if (tempFilesMb >= 100) {
    score -= 3
  }

  const finalScore = Math.max(0, Math.min(100, Math.round(score)))
  const healthStatus = finalScore >= 80 ? 'Healthy' : finalScore >= 55 ? 'Fair' : 'Critical'

  return { healthScore: finalScore, healthStatus, issues }
}

async function runSystemScan() {
  const [cpuUsagePercent, disk, startup] = await Promise.all([
    measureCpuPercent(),
    measureDisk(),
    measureStartupApps(),
  ])
  const ram = measureRam()
  const temp = scanTempDirectory(os.tmpdir())

  const { healthScore, healthStatus, issues } = computeHealthScore({
    cpuUsagePercent,
    ramUsagePercent: ram.ramUsagePercent,
    diskUsagePercent: disk.diskUsagePercent,
    diskFreeGb: disk.diskFreeGb,
    startupAppsCount: startup.startupAppsCount,
    tempFilesMb: temp.tempFilesMb,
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
    ...temp,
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
  runSystemScan,
  getSystemIdentity,
}
