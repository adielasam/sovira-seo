const os = require('os')
const fs = require('fs')
const path = require('path')
const { exec, execFile } = require('child_process')
const {
  SAFE_APP_CACHE_SUBDIRS,
  getAllowedUserRoots,
  getBrowserCacheDirs,
  getAppCacheDirs,
  getCrashDumpDirs,
  measureRecycleBin,
} = require('./storageDoctor')
const { PROTECTED_PROCESS_NAMES } = require('./scanner')

function toMb(bytes) {
  return Number((bytes / 1024 ** 2).toFixed(1))
}

function cleanDirectoryContents(targetDir, maxDepth = 5) {
  let removedFiles = 0
  let skippedFiles = 0
  let freedBytes = 0
  let lockedBytes = 0

  function walk(dir, depth) {
    if (depth > maxDepth) return
    let entries
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name)
      try {
        if (entry.isDirectory()) {
          walk(fullPath, depth + 1)
          try {
            fs.rmdirSync(fullPath)
          } catch {
            // directory still has in-use files or is non-empty
          }
        } else if (entry.isFile()) {
          const stat = fs.lstatSync(fullPath)
          if (stat.isSymbolicLink()) continue
          try {
            try {
              fs.chmodSync(fullPath, 0o666)
            } catch {
              // ignore chmod error on files we don't own
            }
            fs.rmSync(fullPath, { force: true })
            removedFiles++
            freedBytes += stat.size
          } catch {
            skippedFiles++
            lockedBytes += stat.size
          }
        }
      } catch {
        skippedFiles++
      }
    }
  }

  if (targetDir && fs.existsSync(targetDir)) {
    walk(targetDir, 0)
  }

  return { removedFiles, skippedFiles, freedBytes, lockedBytes }
}

function emptyWindowsRecycleBin() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve(false)
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', 'Clear-RecycleBin -Force -ErrorAction SilentlyContinue'],
      { timeout: 20000, windowsHide: true },
      (err) => resolve(!err)
    )
  })
}

async function cleanTempJunk() {
  let removedFiles = 0
  let skippedFiles = 0
  let freedBytes = 0
  let lockedBytes = 0
  const breakdown = []

  // 1. User Temp + writable C:\Windows\Temp
  const tempDirs = [os.tmpdir()]
  const winTemp = path.join(process.env.WINDIR || 'C:\\Windows', 'Temp')
  if (fs.existsSync(winTemp) && path.resolve(winTemp).toLowerCase() !== path.resolve(os.tmpdir()).toLowerCase()) {
    tempDirs.push(winTemp)
  }

  let tempBytes = 0
  for (const dir of tempDirs) {
    const r = cleanDirectoryContents(dir, 5)
    removedFiles += r.removedFiles
    skippedFiles += r.skippedFiles
    freedBytes += r.freedBytes
    lockedBytes += r.lockedBytes
    tempBytes += r.freedBytes
  }
  if (tempBytes > 0) breakdown.push(`Temp ${toMb(tempBytes)} MB`)

  // 2. Browser Caches
  let browserBytes = 0
  for (const dir of getBrowserCacheDirs()) {
    const r = cleanDirectoryContents(dir, 5)
    removedFiles += r.removedFiles
    skippedFiles += r.skippedFiles
    freedBytes += r.freedBytes
    lockedBytes += r.lockedBytes
    browserBytes += r.freedBytes
  }
  if (browserBytes > 0) breakdown.push(`Browser Caches ${toMb(browserBytes)} MB`)

  // 3. App & Dev Caches
  let appBytes = 0
  for (const dir of getAppCacheDirs()) {
    const r = cleanDirectoryContents(dir, 5)
    removedFiles += r.removedFiles
    skippedFiles += r.skippedFiles
    freedBytes += r.freedBytes
    lockedBytes += r.lockedBytes
    appBytes += r.freedBytes
  }
  if (appBytes > 0) breakdown.push(`App Caches ${toMb(appBytes)} MB`)

  // 4. Crash Dumps & Error Logs
  let crashBytes = 0
  for (const dir of getCrashDumpDirs()) {
    const r = cleanDirectoryContents(dir, 4)
    removedFiles += r.removedFiles
    skippedFiles += r.skippedFiles
    freedBytes += r.freedBytes
    lockedBytes += r.lockedBytes
    crashBytes += r.freedBytes
  }
  if (crashBytes > 0) breakdown.push(`Crash Dumps ${toMb(crashBytes)} MB`)

  // 5. Windows Recycle Bin
  const rbBefore = await measureRecycleBin()
  if (rbBefore.files > 0 || rbBefore.bytes > 0) {
    const emptied = await emptyWindowsRecycleBin()
    if (emptied) {
      removedFiles += rbBefore.files
      freedBytes += rbBefore.bytes
      breakdown.push(`Recycle Bin ${toMb(rbBefore.bytes)} MB`)
    }
  }

  const freedMb = toMb(freedBytes)
  const lockedMb = toMb(lockedBytes)
  const detailText = breakdown.length > 0 ? ` (${breakdown.join(', ')})` : ''
  const message =
    removedFiles > 0 || freedMb > 0
      ? `Permanently deleted ${removedFiles} junk items — freed ${freedMb} MB${detailText}${
          skippedFiles > 0 ? `, ${skippedFiles} active files kept safe` : ''
        }.`
      : `System is already clean (${skippedFiles} active in-use files skipped safely).`

  return {
    removedFiles,
    skippedFiles,
    freedMb,
    lockedMb,
    breakdown,
    message,
  }
}

function isAllowedUserFilePath(filePath) {
  if (!filePath || typeof filePath !== 'string') return false
  const resolved = path.resolve(filePath).toLowerCase()
  const allowedRoots = getAllowedUserRoots().map((root) => root.toLowerCase() + path.sep)
  return allowedRoots.some((root) => resolved.startsWith(root))
}

// Permission-based permanent cleanup for Deep Clean selections
async function cleanApprovedItems({ categories = [], filePaths = [] } = {}) {
  const categorySet = new Set(Array.isArray(categories) ? categories : [])
  let removedFiles = 0
  let skippedFiles = 0
  let freedBytes = 0
  const notes = []

  if (categorySet.has('temp')) {
    const r = cleanDirectoryContents(os.tmpdir(), 5)
    removedFiles += r.removedFiles
    skippedFiles += r.skippedFiles
    freedBytes += r.freedBytes
    notes.push(`Temp (${toMb(r.freedBytes)} MB)`)
  }

  if (categorySet.has('browser_cache')) {
    let bBytes = 0
    for (const dir of getBrowserCacheDirs()) {
      const r = cleanDirectoryContents(dir, 5)
      removedFiles += r.removedFiles
      skippedFiles += r.skippedFiles
      freedBytes += r.freedBytes
      bBytes += r.freedBytes
    }
    notes.push(`Browser Caches (${toMb(bBytes)} MB)`)
  }

  if (categorySet.has('app_caches')) {
    let aBytes = 0
    for (const dir of getAppCacheDirs()) {
      const r = cleanDirectoryContents(dir, 5)
      removedFiles += r.removedFiles
      skippedFiles += r.skippedFiles
      freedBytes += r.freedBytes
      aBytes += r.freedBytes
    }
    notes.push(`App Caches (${toMb(aBytes)} MB)`)
  }

  if (categorySet.has('crash_dumps')) {
    let cBytes = 0
    for (const dir of getCrashDumpDirs()) {
      const r = cleanDirectoryContents(dir, 4)
      removedFiles += r.removedFiles
      skippedFiles += r.skippedFiles
      freedBytes += r.freedBytes
      cBytes += r.freedBytes
    }
    notes.push(`Crash Dumps (${toMb(cBytes)} MB)`)
  }

  if (categorySet.has('recycle_bin')) {
    const rbBefore = await measureRecycleBin()
    const ok = await emptyWindowsRecycleBin()
    if (ok) {
      removedFiles += rbBefore.files
      freedBytes += rbBefore.bytes
      notes.push(`Recycle Bin (${toMb(rbBefore.bytes)} MB)`)
    }
  }

  const uniquePaths = Array.from(new Set(Array.isArray(filePaths) ? filePaths : []))
  let approvedFilesRemoved = 0
  let approvedBytes = 0

  for (const fp of uniquePaths) {
    if (!isAllowedUserFilePath(fp)) {
      skippedFiles++
      continue
    }
    try {
      const st = fs.lstatSync(fp)
      if (!st.isFile() || st.isSymbolicLink()) {
        skippedFiles++
        continue
      }
      try {
        fs.chmodSync(fp, 0o666)
      } catch {
        // ignore chmod failure
      }
      fs.rmSync(fp, { force: true })
      approvedFilesRemoved++
      removedFiles++
      approvedBytes += st.size
      freedBytes += st.size
    } catch {
      skippedFiles++
    }
  }

  if (approvedFilesRemoved > 0) {
    notes.push(
      `${approvedFilesRemoved} selected file${approvedFilesRemoved === 1 ? '' : 's'} (${toMb(approvedBytes)} MB)`
    )
  }

  const freedMb = toMb(freedBytes)
  const summary =
    notes.length > 0
      ? `Permanent cleanup complete — freed ${freedMb} MB (${removedFiles} deleted): ${notes.join(', ')}.`
      : 'No items were selected for cleanup.'

  return {
    removedFiles,
    approvedFilesRemoved,
    skippedFiles,
    freedMb,
    message: summary,
  }
}

function isAllowedAppDataPath(targetPath) {
  if (!targetPath || typeof targetPath !== 'string') return false
  const resolved = path.resolve(targetPath).toLowerCase()
  const localRoot = (process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')).toLowerCase() + path.sep
  const roamingRoot = (process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')).toLowerCase() + path.sep
  return resolved.startsWith(localRoot) || resolved.startsWith(roamingRoot)
}

function cleanSingleAppCache(appDataPath, appName = 'Application') {
  if (!isAllowedAppDataPath(appDataPath) || !fs.existsSync(appDataPath)) {
    return {
      removedFiles: 0,
      skippedFiles: 0,
      freedMb: 0,
      message: `No safe AppData cache path found for ${appName}.`,
    }
  }

  let removedFiles = 0
  let skippedFiles = 0
  let freedBytes = 0

  for (const sub of SAFE_APP_CACHE_SUBDIRS) {
    const candidate = path.join(appDataPath, sub)
    if (!fs.existsSync(candidate)) continue
    const r = cleanDirectoryContents(candidate, 4)
    removedFiles += r.removedFiles
    skippedFiles += r.skippedFiles
    freedBytes += r.freedBytes
  }

  const freedMb = toMb(freedBytes)
  return {
    removedFiles,
    skippedFiles,
    freedMb,
    message:
      removedFiles > 0
        ? `Cleaned ${appName} cache: freed ${freedMb} MB (${removedFiles} files deleted).`
        : `${appName} cache is already clean (${skippedFiles} active files skipped).`,
  }
}

function launchAppUninstaller(uninstallString) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32' || !uninstallString || typeof uninstallString !== 'string') {
      return resolve({ launched: false, fallbackSettings: true })
    }
    const raw = uninstallString.trim()

    // Support msiexec commands safely without shell string evaluation
    const msiMatch = raw.match(/msiexec(?:\.exe)?\s+([/A-Za-z0-9{}\-=\s]+)/i)
    if (msiMatch) {
      const args = msiMatch[1]
        .trim()
        .replace(/^\/i\b/i, '/x')
        .split(/\s+/)
        .filter(Boolean)
      const child = execFile('msiexec.exe', args, { windowsHide: false })
      child.unref()
      return resolve({ launched: true, fallbackSettings: false })
    }

    // Parse quoted or unquoted executable path + flags cleanly
    let exePath = ''
    let restArgs = ''
    if (raw.startsWith('"')) {
      const endQuote = raw.indexOf('"', 1)
      if (endQuote > 1) {
        exePath = raw.slice(1, endQuote)
        restArgs = raw.slice(endQuote + 1).trim()
      }
    } else {
      const exeIdx = raw.toLowerCase().indexOf('.exe')
      if (exeIdx > 0) {
        exePath = raw.slice(0, exeIdx + 4)
        restArgs = raw.slice(exeIdx + 4).trim()
      }
    }

    if (exePath && fs.existsSync(exePath)) {
      const args = restArgs ? restArgs.split(/\s+/).filter(Boolean) : []
      const child = execFile(exePath, args, { windowsHide: false })
      child.unref()
      return resolve({ launched: true, fallbackSettings: false })
    }

    resolve({ launched: false, fallbackSettings: true })
  })
}

function restartWindowsPc() {
  return new Promise((resolve, reject) => {
    if (process.env.SOVIRA_DRY_RUN_RESTART === 'true') {
      return resolve({
        dryRun: true,
        message: 'Dry-run mode active: Windows restart command simulated safely.',
      })
    }

    if (process.platform !== 'win32') {
      return reject(new Error('Restart is only supported on Windows.'))
    }

    exec(
      'shutdown /r /t 15 /c "Restart requested remotely via Sovira PC Doctor"',
      { windowsHide: true },
      (err) => {
        if (err) return reject(err)
        resolve({
          dryRun: false,
          message: 'Windows restart scheduled in 15 seconds.',
        })
      }
    )
  })
}

function runPowerShellAction(script, envVars = {}, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      {
        env: { ...process.env, ...envVars },
        timeout: timeoutMs,
        windowsHide: true,
      },
      (err, stdout, stderr) => {
        if (err) {
          return reject(new Error(String(stderr || err.message || 'Windows command failed').trim()))
        }
        resolve(String(stdout || '').trim())
      }
    )
  })
}

async function boostSystemMemory() {
  const totalBytes = os.totalmem()
  const beforeBytes = os.freemem()
  const ramPercentBefore = Math.round(((totalBytes - beforeBytes) / totalBytes) * 100)

  if (process.platform !== 'win32') {
    return {
      freedRamMb: 0,
      trimmedCount: 0,
      ramPercentBefore,
      ramPercentAfter: ramPercentBefore,
      message: 'RAM Boost is only supported on Windows.',
    }
  }

  const protectedCsv = Array.from(PROTECTED_PROCESS_NAMES).join(',')
  const script = `
    $protected = @{}
    foreach ($n in ($env:SOVIRA_PROTECTED_PROCS -split ',')) {
      if ($n) { $protected[$n.Trim().ToLower()] = $true }
    }
    $selfPid = [int]$env:SOVIRA_SELF_PID
    $parentPid = [int]$env:SOVIRA_PARENT_PID

    Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class SoviraMemHelper {
  [DllImport("psapi.dll", SetLastError = true)]
  public static extern bool EmptyWorkingSet(IntPtr hProcess);
}
"@ -ErrorAction SilentlyContinue

    $trimmed = 0
    foreach ($p in (Get-Process -ErrorAction SilentlyContinue)) {
      try {
        if ($p.Id -le 4 -or $p.Id -eq $selfPid -or $p.Id -eq $parentPid) { continue }
        $pname = ($p.ProcessName + '').ToLower()
        if ($protected.ContainsKey($pname)) { continue }
        $handle = $p.Handle
        if ($handle -ne [IntPtr]::Zero -and [SoviraMemHelper]::EmptyWorkingSet($handle)) {
          $trimmed++
        }
      } catch {
        # Skip system/protected processes silently
      }
    }

    [System.GC]::Collect()
    [System.GC]::WaitForPendingFinalizers()
    Write-Output $trimmed
  `

  let trimmedCount = 0
  try {
    const out = await runPowerShellAction(
      script,
      {
        SOVIRA_PROTECTED_PROCS: protectedCsv,
        SOVIRA_SELF_PID: String(process.pid),
        SOVIRA_PARENT_PID: String(process.ppid || 0),
      },
      15000
    )
    trimmedCount = Math.max(0, parseInt(out.split(/\r?\n/).pop() || '0', 10) || 0)
  } catch (err) {
    throw new Error(`Could not trim background memory: ${err.message}`)
  }

  await new Promise((r) => setTimeout(r, 450))

  const afterBytes = os.freemem()
  const ramPercentAfter = Math.round(((totalBytes - afterBytes) / totalBytes) * 100)
  const freedRamMb = Math.max(0, Math.round((afterBytes - beforeBytes) / 1024 ** 2))

  const message =
    freedRamMb > 0
      ? `Boosted RAM — freed ${freedRamMb} MB across ${trimmedCount} background processes (RAM: ${ramPercentBefore}% -> ${ramPercentAfter}%).`
      : `Trimmed working sets for ${trimmedCount} processes — RAM is compacted (${ramPercentAfter}% used). Close heavy apps below to free more memory.`

  return {
    freedRamMb,
    trimmedCount,
    ramPercentBefore,
    ramPercentAfter,
    message,
  }
}

function endUserProcess(processName, pid) {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') {
      return reject(new Error('Process control is only supported on Windows.'))
    }
    const rawName = String(processName || '').trim()
    if (!rawName || !/^[A-Za-z0-9._ \-()]{1,100}$/.test(rawName)) {
      return reject(new Error('Invalid process name.'))
    }
    const baseName = rawName.replace(/\.exe$/i, '').trim()
    const numPid = Number(pid || 0)
    if (
      PROTECTED_PROCESS_NAMES.has(baseName.toLowerCase()) ||
      numPid === process.pid ||
      numPid === process.ppid ||
      (numPid > 0 && numPid <= 4)
    ) {
      return reject(new Error(`"${baseName}" is a protected Windows system process and cannot be closed.`))
    }

    execFile(
      'taskkill.exe',
      ['/F', '/IM', `${baseName}.exe`],
      { timeout: 10000, windowsHide: true },
      (err, _stdout, stderr) => {
        if (err) {
          return reject(
            new Error(String(stderr || err.message || `Could not close ${baseName}.`).trim())
          )
        }
        resolve({
          ended: true,
          processName: baseName,
          message: `Closed ${baseName} to free memory and CPU.`,
        })
      }
    )
  })
}

async function setStartupAppEnabled(name, enabled) {
  if (process.platform !== 'win32') {
    throw new Error('Startup management is only supported on Windows.')
  }
  const cleanName = String(name || '').trim()
  if (!cleanName || /[\r\n`"$]/.test(cleanName)) {
    throw new Error('Invalid startup program name.')
  }
  if (/sovira/i.test(cleanName)) {
    throw new Error('Use the "Start on Windows boot" toggle in the sidebar for Sovira PC Doctor.')
  }

  const script = `
    $name = $env:SOVIRA_STARTUP_NAME
    $enable = $env:SOVIRA_STARTUP_ENABLED -eq '1'
    $runKey = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'
    $approvedKey = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run'

    if (-not (Test-Path $runKey)) {
      throw "Startup registry key not found."
    }
    $runProps = Get-ItemProperty $runKey -ErrorAction Stop
    if (-not ($runProps.PSObject.Properties.Name -contains $name)) {
      throw "Startup entry '$name' was not found in user startup settings."
    }
    if (-not (Test-Path $approvedKey)) {
      New-Item -Path $approvedKey -Force | Out-Null
    }
    if ($enable) {
      $bytes = [byte[]](0x02, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00)
    } else {
      $bytes = [byte[]](0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00)
    }
    Set-ItemProperty -Path $approvedKey -Name $name -Value $bytes -Type Binary -Force
    Write-Output "OK"
  `

  await runPowerShellAction(
    script,
    {
      SOVIRA_STARTUP_NAME: cleanName,
      SOVIRA_STARTUP_ENABLED: enabled ? '1' : '0',
    },
    10000
  )

  return {
    name: cleanName,
    enabled: Boolean(enabled),
    message: `${enabled ? 'Enabled' : 'Disabled'} "${cleanName}" at Windows startup.`,
  }
}

module.exports = {
  cleanDirectoryContents,
  cleanTempJunk,
  cleanApprovedItems,
  cleanSingleAppCache,
  boostSystemMemory,
  endUserProcess,
  setStartupAppEnabled,
  launchAppUninstaller,
  restartWindowsPc,
}
