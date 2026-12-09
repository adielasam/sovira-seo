const os = require('os')
const fs = require('fs')
const path = require('path')
const { exec, execFile } = require('child_process')
const { getBrowserCacheDirs, getCrashDumpDirs } = require('./storageDoctor')

function cleanDirectoryContents(targetDir, maxDepth = 2) {
  let removedFiles = 0
  let skippedFiles = 0
  let freedBytes = 0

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
            // still in use or non-empty
          }
        } else if (entry.isFile()) {
          const stat = fs.statSync(fullPath)
          fs.unlinkSync(fullPath)
          removedFiles++
          freedBytes += stat.size
        }
      } catch {
        skippedFiles++
      }
    }
  }

  if (targetDir && fs.existsSync(targetDir)) {
    walk(targetDir, 0)
  }

  return { removedFiles, skippedFiles, freedBytes }
}

// Safely clears unlocked files inside the user's Temp folder only.
function cleanTempJunk() {
  const { removedFiles, skippedFiles, freedBytes } = cleanDirectoryContents(os.tmpdir(), 2)
  const freedMb = Number((freedBytes / 1024 ** 2).toFixed(1))
  return {
    removedFiles,
    skippedFiles,
    freedMb,
    message: `Cleaned ${removedFiles} temp files (${freedMb} MB freed, ${skippedFiles} active files safely skipped).`,
  }
}

function emptyWindowsRecycleBin() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve(false)
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', 'Clear-RecycleBin -Force -ErrorAction SilentlyContinue'],
      { timeout: 15000, windowsHide: true },
      (err) => resolve(!err)
    )
  })
}

function isAllowedUserFilePath(filePath) {
  if (!filePath || typeof filePath !== 'string') return false
  const resolved = path.resolve(filePath)
  const home = path.resolve(os.homedir())
  const allowedRoots = ['Downloads', 'Desktop', 'Documents', 'Pictures', 'Videos'].map((f) =>
    path.join(home, f).toLowerCase() + path.sep
  )
  const lower = resolved.toLowerCase()
  return allowedRoots.some((root) => lower.startsWith(root))
}

// Permission-based cleanup: ONLY removes categories & exact file paths explicitly approved by the owner.
async function cleanApprovedItems({ categories = [], filePaths = [] } = {}) {
  const categorySet = new Set(Array.isArray(categories) ? categories : [])
  let removedFiles = 0
  let skippedFiles = 0
  let freedBytes = 0
  const notes = []

  if (categorySet.has('temp')) {
    const r = cleanDirectoryContents(os.tmpdir(), 2)
    removedFiles += r.removedFiles
    skippedFiles += r.skippedFiles
    freedBytes += r.freedBytes
    notes.push(`Temp (${Number((r.freedBytes / 1024 ** 2).toFixed(1))} MB)`)
  }

  if (categorySet.has('browser_cache')) {
    let bBytes = 0
    for (const dir of getBrowserCacheDirs()) {
      const r = cleanDirectoryContents(dir, 3)
      removedFiles += r.removedFiles
      skippedFiles += r.skippedFiles
      freedBytes += r.freedBytes
      bBytes += r.freedBytes
    }
    notes.push(`Browser Caches (${Number((bBytes / 1024 ** 2).toFixed(1))} MB)`)
  }

  if (categorySet.has('crash_dumps')) {
    let cBytes = 0
    for (const dir of getCrashDumpDirs()) {
      const r = cleanDirectoryContents(dir, 3)
      removedFiles += r.removedFiles
      skippedFiles += r.skippedFiles
      freedBytes += r.freedBytes
      cBytes += r.freedBytes
    }
    notes.push(`Crash Dumps (${Number((cBytes / 1024 ** 2).toFixed(1))} MB)`)
  }

  if (categorySet.has('recycle_bin')) {
    const ok = await emptyWindowsRecycleBin()
    if (ok) notes.push('Recycle Bin emptied')
  }

  // Delete ONLY explicitly approved duplicate / installer / large user files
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
      fs.unlinkSync(fp)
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
      `${approvedFilesRemoved} approved file${approvedFilesRemoved === 1 ? '' : 's'} (${Number(
        (approvedBytes / 1024 ** 2).toFixed(1)
      )} MB)`
    )
  }

  const freedMb = Number((freedBytes / 1024 ** 2).toFixed(1))
  const summary =
    notes.length > 0
      ? `Approved cleanup complete — freed ${freedMb} MB: ${notes.join(', ')}.`
      : 'No items were selected for cleanup.'

  return {
    removedFiles,
    approvedFilesRemoved,
    skippedFiles,
    freedMb,
    message: summary,
  }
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

module.exports = {
  cleanTempJunk,
  cleanApprovedItems,
  restartWindowsPc,
}
