const path = require('path')
const fs = require('fs')
const { Worker } = require('worker_threads')

function resolveWorkerScript() {
  const defaultPath = path.join(__dirname, 'taskWorker.js')
  const unpackedPath = defaultPath.replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`)
  if (unpackedPath !== defaultPath && fs.existsSync(unpackedPath)) {
    return unpackedPath
  }
  return defaultPath
}

/**
 * Runs heavy filesystem scanning / deletion in a dedicated OS worker thread
 * so the Electron main process & UI stay 100% responsive (never "Not Responding").
 */
function runInWorker(task, args = []) {
  return new Promise((resolve, reject) => {
    let settled = false
    const worker = new Worker(resolveWorkerScript(), {
      workerData: { task, args },
    })

    worker.on('message', (msg) => {
      if (settled) return
      settled = true
      if (msg && msg.ok) {
        resolve(msg.result)
      } else {
        reject(new Error((msg && msg.error) || `Worker task "${task}" failed`))
      }
    })

    worker.on('error', (err) => {
      if (settled) return
      settled = true
      reject(err)
    })

    worker.on('exit', (code) => {
      if (!settled) {
        settled = true
        reject(new Error(`Worker "${task}" exited unexpectedly (code ${code})`))
      }
    })
  })
}

module.exports = { runInWorker }
