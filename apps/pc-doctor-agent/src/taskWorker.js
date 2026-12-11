const { parentPort, workerData } = require('worker_threads')
const { runSystemScan } = require('./scanner')
const { runDeepStorageScan, scanSpaceConsumingApps } = require('./storageDoctor')
const {
  cleanTempJunk,
  cleanApprovedItems,
  cleanSingleAppCache,
  boostSystemMemory,
  endUserProcess,
  setStartupAppEnabled,
} = require('./actions')
const {
  scanDeletedFiles,
  restoreDeletedFile,
  capturePcDnaAndApps,
  locatePc,
} = require('./recoveryAndTracking')
const {
  scanBrowsers,
  restartBrowserCleanly,
  scanBatteryAndThermal,
  scanSecurityAndSmart,
  checkWinfrStatus,
  runEmergencyBackup,
  readWindowsKeyAndVault,
  scanOutdatedApps,
  triggerTheftLockAndAlarm,
} = require('./premiumTools')

async function run() {
  const { task, args = [] } = workerData || {}
  let result

  switch (task) {
    case 'runSystemScan':
      result = await runSystemScan(...args)
      break
    case 'runDeepStorageScan':
      result = await runDeepStorageScan(...args)
      break
    case 'scanSpaceConsumingApps':
      result = await scanSpaceConsumingApps(...args)
      break
    case 'cleanTempJunk':
      result = await cleanTempJunk(...args)
      break
    case 'cleanApprovedItems':
      result = await cleanApprovedItems(...args)
      break
    case 'cleanSingleAppCache':
      result = cleanSingleAppCache(...args)
      break
    case 'boostSystemMemory':
      result = await boostSystemMemory(...args)
      break
    case 'endUserProcess':
      result = await endUserProcess(...args)
      break
    case 'setStartupAppEnabled':
      result = await setStartupAppEnabled(...args)
      break
    case 'scanDeletedFiles':
      result = await scanDeletedFiles(...args)
      break
    case 'restoreDeletedFile':
      result = await restoreDeletedFile(...args)
      break
    case 'capturePcDnaAndApps':
      result = await capturePcDnaAndApps(...args)
      break
    case 'locatePc':
      result = await locatePc(...args)
      break
    case 'scanBrowsers':
      result = await scanBrowsers(...args)
      break
    case 'restartBrowserCleanly':
      result = await restartBrowserCleanly(...args)
      break
    case 'scanBatteryAndThermal':
      result = await scanBatteryAndThermal(...args)
      break
    case 'scanSecurityAndSmart':
      result = await scanSecurityAndSmart(...args)
      break
    case 'checkWinfrStatus':
      result = await checkWinfrStatus(...args)
      break
    case 'runEmergencyBackup':
      result = await runEmergencyBackup(...args)
      break
    case 'readWindowsKeyAndVault':
      result = await readWindowsKeyAndVault(...args)
      break
    case 'scanOutdatedApps':
      result = await scanOutdatedApps(...args)
      break
    case 'triggerTheftLockAndAlarm':
      result = await triggerTheftLockAndAlarm(...args)
      break
    default:
      throw new Error(`Unknown worker task: ${task}`)
  }

  parentPort.postMessage({ ok: true, result })
}

run().catch((err) => {
  parentPort.postMessage({
    ok: false,
    error: err && err.message ? err.message : String(err),
  })
})
