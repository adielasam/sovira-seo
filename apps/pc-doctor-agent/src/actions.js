const os = require('os')
const fs = require('fs')
const path = require('path')
const { exec } = require('child_process')

// Safely clears unlocked files inside the user's Temp folder only.
// Never touches Documents, Desktop, Program Files, or Windows system files.
function cleanTempJunk() {
  const tempDir = os.tmpdir()
  let removedFiles = 0
  let skippedFiles = 0
  let freedBytes = 0

  function cleanFolder(dir, depth) {
    if (depth > 2) return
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
          cleanFolder(fullPath, depth + 1)
          // Remove folder only if now empty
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

  cleanFolder(tempDir, 0)

  const freedMb = Number((freedBytes / 1024 ** 2).toFixed(1))
  return {
    removedFiles,
    skippedFiles,
    freedMb,
    message: `Cleaned ${removedFiles} temp files (${freedMb} MB freed, ${skippedFiles} active files safely skipped).`,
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
  restartWindowsPc,
}
