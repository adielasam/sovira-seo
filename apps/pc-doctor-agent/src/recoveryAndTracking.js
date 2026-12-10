const os = require('os')
const fs = require('fs')
const path = require('path')
const { execFile, spawn } = require('child_process')

function toMb(bytes) {
  return Number((bytes / (1024 * 1024)).toFixed(2))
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

// 1. Scan Deleted Files in Windows Recycle Bin (real original name, original folder, size & delete date)
async function scanDeletedFiles() {
  if (process.platform !== 'win32') {
    return { scannedAt: new Date().toISOString(), totalCount: 0, totalMb: 0, items: [] }
  }

  const script = `
    try {
      $shell = New-Object -ComObject Shell.Application
      $rb = $shell.NameSpace(0x0a)
      $list = @()
      $i = 0
      foreach ($item in $rb.Items()) {
        if ($i -ge 80) { break }
        $i++
        $origFolder = $rb.GetDetailsOf($item, 1)
        $deletedDate = $rb.GetDetailsOf($item, 2)
        $sizeBytes = 0
        try { $sizeBytes = [int64]$item.Size } catch {}
        $list += [PSCustomObject]@{
          name = [string]$item.Name
          originalDir = [string]$origFolder
          deletedDate = [string]$deletedDate
          recyclePath = [string]$item.Path
          sizeBytes = $sizeBytes
          isFolder = [bool]$item.IsFolder
        }
      }
      $list | ConvertTo-Json -Compress
    } catch { Write-Output '[]' }
  `

  const raw = await runPowerShell(script, 15000)
  let parsed = []
  try {
    const obj = JSON.parse(raw || '[]')
    parsed = Array.isArray(obj) ? obj : obj ? [obj] : []
  } catch {
    parsed = []
  }

  const items = parsed
    .filter((x) => x && x.recyclePath)
    .map((x) => ({
      name: String(x.name || path.basename(x.recyclePath)),
      originalDir: String(x.originalDir || ''),
      originalPath: x.originalDir ? path.join(String(x.originalDir), String(x.name || '')) : '',
      deletedDate: String(x.deletedDate || ''),
      recyclePath: String(x.recyclePath),
      sizeBytes: Number(x.sizeBytes || 0),
      sizeMb: toMb(Number(x.sizeBytes || 0)),
      isFolder: Boolean(x.isFolder),
    }))
    .sort((a, b) => b.sizeBytes - a.sizeBytes)

  const totalBytes = items.reduce((s, it) => s + it.sizeBytes, 0)
  return {
    scannedAt: new Date().toISOString(),
    totalCount: items.length,
    totalMb: toMb(totalBytes),
    items,
  }
}

// 2. Restore a Deleted File from Recycle Bin back to its original folder (or Desktop\Sovira-Recovered-Files)
async function restoreDeletedFile({ recyclePath, originalDir, name }) {
  if (!recyclePath || !fs.existsSync(recyclePath)) {
    throw new Error('This deleted file is no longer in the Recycle Bin.')
  }

  let destDir = originalDir && fs.existsSync(originalDir)
    ? originalDir
    : path.join(os.homedir(), 'Desktop', 'Sovira-Recovered-Files')

  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true })
  }

  const baseName = name || path.basename(recyclePath)
  let destPath = path.join(destDir, baseName)
  if (fs.existsSync(destPath)) {
    const parsed = path.parse(baseName)
    destPath = path.join(destDir, `${parsed.name} (Restored ${Date.now()})${parsed.ext}`)
  }

  try {
    fs.renameSync(recyclePath, destPath)
  } catch {
    fs.cpSync(recyclePath, destPath, { recursive: true })
    try {
      fs.rmSync(recyclePath, { recursive: true, force: true })
    } catch {
      // keep copy safely
    }
  }

  return {
    ok: true,
    restoredTo: destPath,
    message: `Restored "${baseName}" to ${destDir}`,
  }
}

// 3. Hardware DNA & Post-Format Installed App Inventory Vault
async function capturePcDnaAndApps() {
  const cpus = os.cpus()
  const nets = os.networkInterfaces()
  let macAddress = ''
  let localIp = ''
  for (const ifaceList of Object.values(nets)) {
    for (const iface of ifaceList || []) {
      if (!iface.internal && iface.family === 'IPv4' && !localIp) {
        localIp = iface.address
        macAddress = iface.mac || ''
      }
    }
  }

  let hardwareUuid = ''
  let biosSerial = ''
  let diskModel = ''
  let apps = []

  if (process.platform === 'win32') {
    const hwScript = `
      try {
        $prod = Get-CimInstance Win32_ComputerSystemProduct | Select-Object -First 1 UUID
        $bios = Get-CimInstance Win32_BIOS | Select-Object -First 1 SerialNumber
        $disk = Get-CimInstance Win32_DiskDrive | Select-Object -First 1 Model
        [PSCustomObject]@{
          uuid = [string]$prod.UUID
          serial = [string]$bios.SerialNumber
          disk = [string]$disk.Model
        } | ConvertTo-Json -Compress
      } catch { Write-Output '{}' }
    `
    const hwRaw = await runPowerShell(hwScript, 10000)
    try {
      const hw = JSON.parse(hwRaw || '{}')
      hardwareUuid = String(hw.uuid || '').trim()
      biosSerial = String(hw.serial || '').trim()
      diskModel = String(hw.disk || '').trim()
    } catch {
      // ignore
    }

    const appsScript = `
      try {
        $paths = @(
          'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
          'HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
          'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'
        )
        $raw = Get-ItemProperty $paths -ErrorAction SilentlyContinue |
          Where-Object { $_.DisplayName -and $_.SystemComponent -ne 1 -and $_.DisplayName -notmatch 'Update for|Security Update|Redistributable|Runtime' } |
          Select-Object DisplayName, DisplayVersion, Publisher |
          Sort-Object DisplayName -Unique |
          Select-Object -First 60
        $raw | ConvertTo-Json -Compress
      } catch { Write-Output '[]' }
    `
    const appsRaw = await runPowerShell(appsScript, 15000)
    try {
      const parsed = JSON.parse(appsRaw || '[]')
      const arr = Array.isArray(parsed) ? parsed : parsed ? [parsed] : []
      apps = arr
        .filter((a) => a && a.DisplayName)
        .map((a) => ({
          name: String(a.DisplayName).trim(),
          version: String(a.DisplayVersion || '').trim(),
          publisher: String(a.Publisher || '').trim(),
        }))
    } catch {
      apps = []
    }
  }

  return {
    capturedAt: new Date().toISOString(),
    hardwareUuid: hardwareUuid || `PC-${os.hostname()}`,
    biosSerial: biosSerial || 'Unavailable',
    hostname: os.hostname(),
    cpuModel: cpus[0]?.model?.trim() || 'Windows Processor',
    totalRamGb: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
    diskModel: diskModel || 'System Drive',
    macAddress: macAddress || 'Unavailable',
    localIp: localIp || 'Unavailable',
    appsCount: apps.length,
    installedApps: apps,
  }
}

// 4. Reinstall a backed-up app using Windows built-in winget (post-format restore!)
function reinstallAppViaWinget(appName) {
  if (!appName || typeof appName !== 'string') {
    throw new Error('App name is required to restore via Windows Package Manager.')
  }
  const safeName = appName.replace(/["&|<>^]/g, '').trim()
  if (!safeName) throw new Error('Invalid app name.')

  const child = spawn(
    'cmd.exe',
    ['/c', 'start', '""', 'cmd', '/k', `echo Restoring "${safeName}" via Sovira PC Doctor... && winget install --name "${safeName}" --accept-package-agreements --accept-source-agreements`],
    { detached: true, stdio: 'ignore' }
  )
  child.unref()

  return {
    ok: true,
    message: `Launched Windows installer (winget) to restore "${safeName}".`,
  }
}

// 5. Free Anti-Theft PC Location Tracker (Windows GPS Sensor + Free Zero-Key IP Geolocation)
async function locatePc() {
  let gps = null

  // Attempt native Windows Location Service (GPS / Wi-Fi triangulation) if enabled on Windows
  if (process.platform === 'win32') {
    const gpsScript = `
      try {
        Add-Type -AssemblyName System.Device
        $watcher = New-Object System.Device.Location.GeoCoordinateWatcher
        $watcher.Start()
        for ($i = 0; $i -lt 12; $i++) {
          if (-not $watcher.Position.Location.IsUnknown) { break }
          Start-Sleep -Milliseconds 250
        }
        $loc = $watcher.Position.Location
        $watcher.Stop()
        if (-not $loc.IsUnknown) {
          [PSCustomObject]@{
            lat = $loc.Latitude
            lng = $loc.Longitude
            accuracyM = [math]::Round($loc.HorizontalAccuracy)
          } | ConvertTo-Json -Compress
        }
      } catch {}
    `
    const gpsRaw = await runPowerShell(gpsScript, 6000)
    try {
      const parsed = JSON.parse(gpsRaw || 'null')
      if (parsed && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
        gps = parsed
      }
    } catch {
      // fallback cleanly to free IP geolocation
    }
  }

  // Free zero-API-key IP geolocation (ipwho.is with ipapi.co fallback)
  let geo = null
  try {
    const res = await fetch('https://ipwho.is/', { signal: AbortSignal.timeout(6000) })
    if (res.ok) {
      const d = await res.json()
      if (d && d.success !== false && typeof d.latitude === 'number') {
        geo = {
          publicIp: d.ip || '',
          city: d.city || '',
          region: d.region || '',
          country: d.country || '',
          isp: d.connection?.isp || d.connection?.org || '',
          latitude: d.latitude,
          longitude: d.longitude,
        }
      }
    }
  } catch {
    // try fallback provider
  }

  if (!geo) {
    try {
      const res = await fetch('https://ipapi.co/json/', { signal: AbortSignal.timeout(6000) })
      if (res.ok) {
        const d = await res.json()
        if (d && typeof d.latitude === 'number') {
          geo = {
            publicIp: d.ip || '',
            city: d.city || '',
            region: d.region || '',
            country: d.country_name || '',
            isp: d.org || '',
            latitude: d.latitude,
            longitude: d.longitude,
          }
        }
      }
    } catch {
      // offline
    }
  }

  const latitude = gps ? gps.lat : geo ? geo.latitude : null
  const longitude = gps ? gps.lng : geo ? geo.longitude : null
  const source = gps ? `Windows GPS/Wi-Fi (±${gps.accuracyM}m)` : geo ? 'Network IP Geolocation' : 'Offline'
  const mapsUrl =
    latitude !== null && longitude !== null
      ? `https://www.google.com/maps?q=${latitude},${longitude}`
      : null

  return {
    locatedAt: new Date().toISOString(),
    source,
    latitude,
    longitude,
    accuracyM: gps ? gps.accuracyM : null,
    city: geo?.city || 'Unknown',
    region: geo?.region || '',
    country: geo?.country || '',
    isp: geo?.isp || '',
    publicIp: geo?.publicIp || 'Offline',
    mapsUrl,
  }
}

module.exports = {
  scanDeletedFiles,
  restoreDeletedFile,
  capturePcDnaAndApps,
  reinstallAppViaWinget,
  locatePc,
}
