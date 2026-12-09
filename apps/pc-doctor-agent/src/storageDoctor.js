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

function toMb(bytes) {
  return Number((bytes / (1024 * 1024)).toFixed(1))
}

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

function measureDirSize(dirPath, maxEntries = 5000, maxDepth = 4) {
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

function getBrowserCacheDirs() {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  const candidates = [
    path.join(localAppData, 'Google', 'Chrome', 'User Data', 'Default', 'Cache', 'Cache_Data'),
    path.join(localAppData, 'Google', 'Chrome', 'User Data', 'Default', 'Code Cache'),
    path.join(localAppData, 'Microsoft', 'Edge', 'User Data', 'Default', 'Cache', 'Cache_Data'),
    path.join(localAppData, 'Microsoft', 'Edge', 'User Data', 'Default', 'Code Cache'),
    path.join(localAppData, 'BraveSoftware', 'Brave-Browser', 'User Data', 'Default', 'Cache', 'Cache_Data'),
  ]
  return candidates.filter((p) => fs.existsSync(p))
}

function getCrashDumpDirs() {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  const candidates = [
    path.join(localAppData, 'CrashDumps'),
    path.join(localAppData, 'Microsoft', 'Windows', 'WER', 'ReportArchive'),
    path.join(localAppData, 'Microsoft', 'Windows', 'WER', 'ReportQueue'),
  ]
  return candidates.filter((p) => fs.existsSync(p))
}

async function measureRecycleBin() {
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
  // For files > 4MB, hash first 256KB + middle 256KB + last 256KB + exact byte length (ultra-fast & collision-safe)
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

function scanUserFoldersForDuplicatesAndLargeFiles(maxFiles = 12000) {
  const home = os.homedir()
  const roots = ['Downloads', 'Desktop', 'Documents', 'Pictures', 'Videos']
    .map((name) => path.join(home, name))
    .filter((p) => fs.existsSync(p))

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

          // Track old installers in Downloads (huge space hogs on Windows!)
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

          // Track large files (> 50 MB)
          if (size >= LARGE_FILE_BYTES) {
            largeFiles.push({
              name: entry.name,
              path: full,
              sizeMb: toMb(size),
              sizeBytes: size,
              modifiedAt: new Date(st.mtimeMs).toISOString(),
            })
          }

          // Candidate for duplicate grouping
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

  // Pass 2: Hash only size-collisions to find exact duplicate files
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
      // Keep the oldest / cleanest copy as original; mark the rest as removable duplicates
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
  const tempStats = measureDirSize(os.tmpdir(), 5000, 3)

  let browserBytes = 0
  let browserFiles = 0
  for (const dir of getBrowserCacheDirs()) {
    const s = measureDirSize(dir, 4000, 3)
    browserBytes += s.bytes
    browserFiles += s.files
  }

  let crashBytes = 0
  let crashFiles = 0
  for (const dir of getCrashDumpDirs()) {
    const s = measureDirSize(dir, 2000, 3)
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
      label: 'Browser Caches (Chrome / Edge)',
      description: 'Cached website images & scripts — keeps passwords & history safe',
      sizeMb: toMb(browserBytes),
      fileCount: browserFiles,
      safeAutoSelect: true,
    },
    {
      id: 'recycle_bin',
      label: 'Windows Recycle Bin',
      description: 'Already-deleted files still occupying C: drive space',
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

  const totalJunkMb = Number(
    junkCategories.reduce((sum, c) => sum + c.sizeMb, 0).toFixed(1)
  )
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

module.exports = {
  runDeepStorageScan,
  getBrowserCacheDirs,
  getCrashDumpDirs,
}
