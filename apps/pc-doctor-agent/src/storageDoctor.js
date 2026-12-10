const os = require('os')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { execFile } = require('child_process')

const MIN_DUPLICATE_BYTES = 100 * 1024 // 100 KB minimum for duplicate detection
const LARGE_FILE_BYTES = 50 * 1024 * 1024 // 50 MB threshold for Large Space Hogs
const OLD_INSTALLER_DAYS = 14
const INSTALLER_EXTS = new Set(['.exe', '.msi', '.msix', '.iso', '.cab'])

const SKIP_DIR_NAMES = new Set([
  'node_modules',
  '.git',
  '.next',
  '.cache',
  'AppData',
  '$RECYCLE.BIN',
  'System Volume Information',
  'Windows',
  'Program Files',
  'Program Files (x86)',
])

const SAFE_APP_CACHE_SUBDIRS = [
  'Cache',
  path.join('Cache', 'Cache_Data'),
  'Code Cache',
  'GPUCache',
  'GrShaderCache',
  'CachedData',
  'logs',
  'Temp',
]

function toMb(bytes) {
  return Number((bytes / (1024 * 1024)).toFixed(1))
}

function uniqueExistingDirs(dirs) {
  const seen = new Set()
  const out = []
  for (const dir of dirs) {
    if (!dir) continue
    const resolved = path.resolve(dir)
    const key = resolved.toLowerCase()
    if (seen.has(key)) continue
    try {
      if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
        seen.add(key)
        out.push(resolved)
      }
    } catch {
      // skip inaccessible directory
    }
  }
  return out
}

function runPowerShell(script, timeoutMs = 10000) {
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

function measureDirSize(dirPath, maxEntries = 5000, maxDepth = 5) {
  let bytes = 0
  let files = 0
  let visited = 0

  function walk(dir, depth) {
    if (depth > maxDepth || visited >= maxEntries) return
    let entries
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (visited >= maxEntries) break
      visited++
      const full = path.join(dir, entry.name)
      try {
        if (entry.isDirectory()) {
          walk(full, depth + 1)
        } else if (entry.isFile()) {
          const st = fs.statSync(full)
          bytes += st.size
          files++
        }
      } catch {
        // skip locked files
      }
    }
  }

  if (dirPath && fs.existsSync(dirPath)) {
    walk(dirPath, 0)
  }
  return { bytes, files }
}

function collectChromiumProfileCaches(userDataDir) {
  const dirs = []
  if (!userDataDir || !fs.existsSync(userDataDir)) return dirs
  let entries = []
  try {
    entries = fs.readdirSync(userDataDir, { withFileTypes: true })
  } catch {
    return dirs
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    if (entry.name !== 'Default' && !/^Profile \d+$/i.test(entry.name)) continue
    const profileRoot = path.join(userDataDir, entry.name)
    dirs.push(
      path.join(profileRoot, 'Cache', 'Cache_Data'),
      path.join(profileRoot, 'Code Cache'),
      path.join(profileRoot, 'GPUCache'),
      path.join(profileRoot, 'GrShaderCache'),
      path.join(profileRoot, 'Service Worker', 'CacheStorage')
    )
  }
  return dirs
}

function getBrowserCacheDirs() {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  const roamingAppData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')

  const candidates = [
    ...collectChromiumProfileCaches(path.join(localAppData, 'Google', 'Chrome', 'User Data')),
    ...collectChromiumProfileCaches(path.join(localAppData, 'Microsoft', 'Edge', 'User Data')),
    ...collectChromiumProfileCaches(path.join(localAppData, 'BraveSoftware', 'Brave-Browser', 'User Data')),
    ...collectChromiumProfileCaches(path.join(roamingAppData, 'Opera Software', 'Opera Stable')),
  ]

  // Firefox profile cache2 folders (only disposable cache2, never logins/cookies)
  const ffProfiles = path.join(localAppData, 'Mozilla', 'Firefox', 'Profiles')
  if (fs.existsSync(ffProfiles)) {
    try {
      for (const entry of fs.readdirSync(ffProfiles, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          candidates.push(path.join(ffProfiles, entry.name, 'cache2'))
        }
      }
    } catch {
      // ignore
    }
  }

  return uniqueExistingDirs(candidates)
}

function getAppCacheDirs() {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  const roamingAppData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')

  const candidates = [
    path.join(localAppData, 'npm-cache'),
    path.join(roamingAppData, 'npm-cache'),
    path.join(localAppData, 'pip', 'cache'),
    path.join(localAppData, 'Yarn', 'Cache'),
    path.join(roamingAppData, 'Code', 'Cache'),
    path.join(roamingAppData, 'Code', 'CachedData'),
    path.join(roamingAppData, 'Code', 'logs'),
    path.join(roamingAppData, 'discord', 'Cache'),
    path.join(roamingAppData, 'discord', 'Code Cache'),
    path.join(roamingAppData, 'discord', 'GPUCache'),
    path.join(localAppData, 'SquirrelTemp'),
    path.join(localAppData, 'NuGet', 'v3-cache'),
  ]

  return uniqueExistingDirs(candidates)
}

function getCrashDumpDirs() {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  const windowsDir = process.env.WINDIR || 'C:\\Windows'
  const candidates = [
    path.join(localAppData, 'CrashDumps'),
    path.join(localAppData, 'Microsoft', 'Windows', 'WER', 'ReportArchive'),
    path.join(localAppData, 'Microsoft', 'Windows', 'WER', 'ReportQueue'),
    path.join(windowsDir, 'Minidump'),
  ]
  return uniqueExistingDirs(candidates)
}

async function measureRecycleBin() {
  if (process.platform !== 'win32') return { files: 0, bytes: 0 }
  const script = `
    try {
      $shell = New-Object -ComObject Shell.Application
      $rb = $shell.NameSpace(0x0a)
      $count = 0
      $size = [int64]0
      foreach ($item in $rb.Items()) {
        $count++
        try { $size += [int64]$item.Size } catch {}
      }
      Write-Output "$count,$size"
    } catch { Write-Output "0,0" }
  `
  const out = await runPowerShell(script, 8000)
  const parts = out.split(',').map((n) => Number(n.trim()))
  if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return { files: parts[0], bytes: parts[1] }
  }
  return { files: 0, bytes: 0 }
}

function hashFileFast(filePath, fileSize) {
  // Hash first + middle + last 256KB + exact size for speed and low false-positive risk
  const hash = crypto.createHash('sha256')
  hash.update(String(fileSize) + ':')
  if (fileSize <= 4 * 1024 * 1024) {
    const buf = fs.readFileSync(filePath)
    hash.update(buf)
    return hash.digest('hex')
  }
  const fd = fs.openSync(filePath, 'r')
  try {
    const chunkSize = 256 * 1024
    const buf = Buffer.alloc(chunkSize)
    const offsets = [0, Math.floor(fileSize / 2) - Math.floor(chunkSize / 2), fileSize - chunkSize]
    for (const offset of offsets) {
      const bytesRead = fs.readSync(fd, buf, 0, chunkSize, Math.max(0, offset))
      hash.update(buf.subarray(0, bytesRead))
    }
    return hash.digest('hex')
  } finally {
    fs.closeSync(fd)
  }
}

function getAllowedUserRoots() {
  const home = os.homedir()
  const oneDrive = process.env.OneDrive || path.join(home, 'OneDrive')
  const folderNames = ['Downloads', 'Desktop', 'Documents', 'Pictures', 'Videos']
  const candidateRoots = [
    ...folderNames.map((name) => path.join(home, name)),
    ...folderNames.map((name) => path.join(oneDrive, name)),
  ]
  return uniqueExistingDirs(candidateRoots)
}

function scanUserFoldersForDuplicatesAndLargeFiles(maxFiles = 14000) {
  const roots = getAllowedUserRoots()
  const sizeMap = new Map()
  const largeFiles = []
  const oldInstallers = []
  const cutoffMs = Date.now() - OLD_INSTALLER_DAYS * 24 * 60 * 60 * 1000
  let scannedFiles = 0

  function walk(dir, depth, isDownloadsRoot) {
    if (depth > 5 || scannedFiles >= maxFiles) return
    let entries
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (scannedFiles >= maxFiles) break
      if (entry.isDirectory()) {
        if (SKIP_DIR_NAMES.has(entry.name) || entry.name.startsWith('.')) continue
        walk(path.join(dir, entry.name), depth + 1, isDownloadsRoot)
      } else if (entry.isFile()) {
        scannedFiles++
        const full = path.join(dir, entry.name)
        try {
          const st = fs.statSync(full)
          const size = st.size

          const ext = path.extname(entry.name).toLowerCase()
          if (isDownloadsRoot && INSTALLER_EXTS.has(ext) && size >= 5 * 1024 * 1024 && st.mtimeMs <= cutoffMs) {
            oldInstallers.push({
              name: entry.name,
              path: full,
              sizeMb: toMb(size),
              sizeBytes: size,
              modifiedAt: new Date(st.mtimeMs).toISOString(),
            })
          }

          if (size >= LARGE_FILE_BYTES) {
            largeFiles.push({
              name: entry.name,
              path: full,
              sizeMb: toMb(size),
              sizeBytes: size,
              modifiedAt: new Date(st.mtimeMs).toISOString(),
            })
          }

          if (size >= MIN_DUPLICATE_BYTES) {
            const list = sizeMap.get(size)
            if (list) list.push({ name: entry.name, path: full, size, mtimeMs: st.mtimeMs })
            else sizeMap.set(size, [{ name: entry.name, path: full, size, mtimeMs: st.mtimeMs }])
          }
        } catch {
          // skip unreadable file
        }
      }
    }
  }

  for (const root of roots) {
    const isDownloads = path.basename(root).toLowerCase() === 'downloads'
    walk(root, 0, isDownloads)
  }

  const duplicateGroups = []
  let duplicateFilesCount = 0
  let duplicateWastedBytes = 0

  for (const [size, files] of sizeMap.entries()) {
    if (files.length < 2) continue
    const hashMap = new Map()
    for (const file of files) {
      try {
        const digest = hashFileFast(file.path, size)
        const group = hashMap.get(digest)
        if (group) group.push(file)
        else hashMap.set(digest, [file])
      } catch {
        // skip locked file
      }
    }

    for (const [digest, matches] of hashMap.entries()) {
      if (matches.length < 2) continue
      matches.sort((a, b) => a.path.length - b.path.length || a.mtimeMs - b.mtimeMs)
      const [keep, ...dupes] = matches
      const wastedBytes = size * dupes.length
      duplicateFilesCount += dupes.length
      duplicateWastedBytes += wastedBytes

      duplicateGroups.push({
        hash: digest.slice(0, 12),
        name: keep.name,
        sizeMb: toMb(size),
        wastedMb: toMb(wastedBytes),
        keepPath: keep.path,
        duplicates: dupes.map((d) => ({
          name: d.name,
          path: d.path,
          sizeMb: toMb(d.size),
        })),
      })
    }
  }

  duplicateGroups.sort((a, b) => b.wastedMb - a.wastedMb)
  largeFiles.sort((a, b) => b.sizeBytes - a.sizeBytes)
  oldInstallers.sort((a, b) => b.sizeBytes - a.sizeBytes)

  return {
    scannedFiles,
    duplicateGroups: duplicateGroups.slice(0, 25),
    duplicateFilesCount,
    duplicateWastedMb: toMb(duplicateWastedBytes),
    oldInstallers: oldInstallers.slice(0, 20),
    oldInstallersMb: toMb(oldInstallers.reduce((sum, f) => sum + f.sizeBytes, 0)),
    largeFiles: largeFiles.slice(0, 15).map(({ sizeBytes: _sb, ...rest }) => rest),
  }
}

async function runDeepStorageScan() {
  const tempStats = measureDirSize(os.tmpdir(), 6000, 5)

  let browserBytes = 0
  let browserFiles = 0
  for (const dir of getBrowserCacheDirs()) {
    const s = measureDirSize(dir, 5000, 5)
    browserBytes += s.bytes
    browserFiles += s.files
  }

  let appCacheBytes = 0
  let appCacheFiles = 0
  for (const dir of getAppCacheDirs()) {
    const s = measureDirSize(dir, 5000, 5)
    appCacheBytes += s.bytes
    appCacheFiles += s.files
  }

  let crashBytes = 0
  let crashFiles = 0
  for (const dir of getCrashDumpDirs()) {
    const s = measureDirSize(dir, 2500, 4)
    crashBytes += s.bytes
    crashFiles += s.files
  }

  const [recycleBin, userScan] = await Promise.all([
    measureRecycleBin(),
    Promise.resolve(scanUserFoldersForDuplicatesAndLargeFiles()),
  ])

  const junkCategories = [
    {
      id: 'temp',
      label: 'Windows Temp Files',
      description: 'Safe temporary files left behind by installers & apps',
      sizeMb: toMb(tempStats.bytes),
      fileCount: tempStats.files,
      safeAutoSelect: true,
    },
    {
      id: 'browser_cache',
      label: 'Browser Caches (Chrome / Edge / Brave / Firefox)',
      description: 'Cached website assets & scripts — keeps passwords & history safe',
      sizeMb: toMb(browserBytes),
      fileCount: browserFiles,
      safeAutoSelect: true,
    },
    {
      id: 'app_caches',
      label: 'App & Developer Caches (VS Code, npm, pip, Discord)',
      description: 'Disposable app cache & old logs — projects and logins stay safe',
      sizeMb: toMb(appCacheBytes),
      fileCount: appCacheFiles,
      safeAutoSelect: true,
    },
    {
      id: 'recycle_bin',
      label: 'Windows Recycle Bin',
      description: 'Deleted files still occupying C: drive space until emptied',
      sizeMb: toMb(recycleBin.bytes),
      fileCount: recycleBin.files,
      safeAutoSelect: false,
    },
    {
      id: 'crash_dumps',
      label: 'Crash Dumps & Error Logs',
      description: 'Old Windows error report dumps & diagnostic logs',
      sizeMb: toMb(crashBytes),
      fileCount: crashFiles,
      safeAutoSelect: true,
    },
  ]

  const totalJunkMb = Number(junkCategories.reduce((sum, c) => sum + c.sizeMb, 0).toFixed(1))
  const totalReclaimableMb = Number(
    (totalJunkMb + userScan.duplicateWastedMb + userScan.oldInstallersMb).toFixed(1)
  )

  return {
    scannedAt: new Date().toISOString(),
    scannedUserFiles: userScan.scannedFiles,
    totalJunkMb,
    totalReclaimableMb,
    junkCategories,
    duplicateFilesCount: userScan.duplicateFilesCount,
    duplicateWastedMb: userScan.duplicateWastedMb,
    duplicateGroups: userScan.duplicateGroups,
    oldInstallersMb: userScan.oldInstallersMb,
    oldInstallers: userScan.oldInstallers,
    largeFiles: userScan.largeFiles,
  }
}

function measureAppSafeCacheBytes(appDir) {
  let bytes = 0
  if (!appDir || !fs.existsSync(appDir)) return 0
  for (const sub of SAFE_APP_CACHE_SUBDIRS) {
    const candidate = path.join(appDir, sub)
    if (fs.existsSync(candidate)) {
      bytes += measureDirSize(candidate, 2500, 4).bytes
    }
  }
  return bytes
}

function normalizeAppKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\(64-bit\)|\(x64\)|\(x86\)/g, '')
    .replace(/[^a-z0-9]/g, '')
}

async function scanSpaceConsumingApps() {
  const registryScript = `
    $paths = @(
      'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
      'HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
      'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'
    )
    $items = Get-ItemProperty $paths -ErrorAction SilentlyContinue |
      Where-Object {
        $_.DisplayName -and
        -not $_.SystemComponent -and
        $_.DisplayName -notmatch '^(Update for|Security Update|Hotfix|KB\\d+)'
      } |
      Select-Object DisplayName, Publisher, EstimatedSize, InstallLocation, UninstallString |
      Sort-Object EstimatedSize -Descending |
      Select-Object -First 60
    $items | ConvertTo-Json -Compress
  `

  const rawJson = process.platform === 'win32' ? await runPowerShell(registryScript, 10000) : '[]'
  let regApps = []
  try {
    const parsed = JSON.parse(rawJson || '[]')
    regApps = Array.isArray(parsed) ? parsed : parsed ? [parsed] : []
  } catch {
    regApps = []
  }

  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  const roamingAppData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
  const skipAppDataNames = new Set(['Temp', 'Microsoft', 'Packages', 'D3DSCache', 'ConnectedDevicesPlatform'])

  const appDataRoots = [
    { dir: localAppData, source: 'AppData Local' },
    { dir: path.join(localAppData, 'Programs'), source: 'Installed User App' },
    { dir: roamingAppData, source: 'AppData Roaming' },
  ]

  const folderEntries = []
  for (const root of appDataRoots) {
    if (!fs.existsSync(root.dir)) continue
    let entries = []
    try {
      entries = fs.readdirSync(root.dir, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      if (skipAppDataNames.has(entry.name)) continue
      const full = path.join(root.dir, entry.name)
      const measured = measureDirSize(full, 2500, 3)
      const sizeMb = toMb(measured.bytes)
      if (sizeMb < 10) continue
      const cacheMb = toMb(measureAppSafeCacheBytes(full))
      folderEntries.push({
        name: entry.name,
        path: full,
        sizeMb,
        cacheMb,
        source: root.source,
      })
    }
  }

  const appMap = new Map()

  for (const reg of regApps) {
    const displayName = String(reg.DisplayName || '').trim()
    if (!displayName) continue
    const sizeMb = reg.EstimatedSize ? Number((Number(reg.EstimatedSize) / 1024).toFixed(1)) : 0
    const key = normalizeAppKey(displayName)
    if (!key) continue

    const existing = appMap.get(key)
    if (!existing || sizeMb > existing.sizeMb) {
      appMap.set(key, {
        id: key,
        name: displayName,
        publisher: String(reg.Publisher || 'Installed App').trim(),
        sizeMb,
        cacheMb: existing?.cacheMb || 0,
        installLocation: reg.InstallLocation ? String(reg.InstallLocation).trim() : null,
        appDataPath: existing?.appDataPath || null,
        uninstallString: reg.UninstallString ? String(reg.UninstallString).trim() : null,
        source: 'Windows Registry',
      })
    }
  }

  for (const folder of folderEntries) {
    const fKey = normalizeAppKey(folder.name)
    if (!fKey) continue

    let matchedKey = null
    if (appMap.has(fKey)) {
      matchedKey = fKey
    } else if (fKey.length >= 4) {
      for (const existingKey of appMap.keys()) {
        if (existingKey.includes(fKey) || fKey.includes(existingKey)) {
          matchedKey = existingKey
          break
        }
      }
    }

    if (matchedKey) {
      const target = appMap.get(matchedKey)
      target.sizeMb = Math.max(target.sizeMb, folder.sizeMb)
      target.cacheMb = Math.max(target.cacheMb, folder.cacheMb)
      target.appDataPath = folder.path
      if (!target.installLocation && folder.source === 'Installed User App') {
        target.installLocation = folder.path
      }
    } else {
      appMap.set(fKey, {
        id: fKey,
        name: folder.name,
        publisher: folder.source,
        sizeMb: folder.sizeMb,
        cacheMb: folder.cacheMb,
        installLocation: folder.source === 'Installed User App' ? folder.path : null,
        appDataPath: folder.path,
        uninstallString: null,
        source: folder.source,
      })
    }
  }

  const apps = Array.from(appMap.values())
    .filter((a) => a.sizeMb >= 5)
    .sort((a, b) => b.sizeMb - a.sizeMb)
    .slice(0, 25)

  const totalMeasuredMb = Number(apps.reduce((sum, a) => sum + a.sizeMb, 0).toFixed(1))

  return {
    scannedAt: new Date().toISOString(),
    apps,
    totalMeasuredMb,
  }
}

module.exports = {
  SAFE_APP_CACHE_SUBDIRS,
  getAllowedUserRoots,
  runDeepStorageScan,
  scanSpaceConsumingApps,
  getBrowserCacheDirs,
  getAppCacheDirs,
  getCrashDumpDirs,
  measureRecycleBin,
}
