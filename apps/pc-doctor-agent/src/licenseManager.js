const fs = require('fs')
const os = require('os')
const path = require('path')
const crypto = require('crypto')
const { execFile } = require('child_process')

const TRIAL_DAYS = 14
const OFFLINE_GRACE_DAYS = 14

function getLicenseStorePath() {
  const baseDir = process.env.APPDATA || path.join(os.homedir(), '.sovira-pc-doctor')
  return path.join(baseDir, 'SoviraPCDoctor', 'license-state.json')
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

async function getHardwareDna() {
  const cpus = os.cpus()
  const nets = os.networkInterfaces()
  let macAddress = ''
  for (const list of Object.values(nets)) {
    for (const iface of list || []) {
      if (!iface.internal && iface.family === 'IPv4' && iface.mac && iface.mac !== '00:00:00:00:00:00') {
        macAddress = iface.mac.toUpperCase()
        break
      }
    }
    if (macAddress) break
  }

  let hardwareUuid = ''
  let diskSerial = ''
  let biosSerial = ''

  if (process.platform === 'win32') {
    const raw = await runPowerShell(`
      try {
        $prod = Get-CimInstance Win32_ComputerSystemProduct | Select-Object -First 1 UUID
        $disk = Get-CimInstance Win32_DiskDrive | Select-Object -First 1 SerialNumber
        $bios = Get-CimInstance Win32_BIOS | Select-Object -First 1 SerialNumber
        [PSCustomObject]@{
          uuid = [string]$prod.UUID
          diskSerial = [string]$disk.SerialNumber
          biosSerial = [string]$bios.SerialNumber
        } | ConvertTo-Json -Compress
      } catch { Write-Output '{}' }
    `)
    try {
      const parsed = JSON.parse(raw || '{}')
      hardwareUuid = String(parsed.uuid || '').trim()
      diskSerial = String(parsed.diskSerial || '').trim()
      biosSerial = String(parsed.biosSerial || '').trim()
    } catch {
      // fallback
    }
  }

  const coreSeed = [hardwareUuid, diskSerial || biosSerial, macAddress]
    .map((s) => String(s || '').trim().toUpperCase())
    .filter(Boolean)
    .join('|') || os.hostname().toUpperCase()

  const localDnaHash = crypto.createHash('sha256').update(`LOCAL_DNA:${coreSeed}`).digest('hex')

  return {
    hardwareUuid: hardwareUuid || `PC-${os.hostname()}`,
    diskSerial: diskSerial || biosSerial || 'Unavailable',
    biosSerial: biosSerial || 'Unavailable',
    macAddress: macAddress || 'Unavailable',
    hostname: os.hostname(),
    osVersion: `${os.type()} ${os.release()} (${os.arch()})`,
    cpuModel: cpus[0]?.model?.trim() || 'Windows Processor',
    totalRamGb: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
    localDnaHash,
  }
}

function sealLocalRecord(record, localDnaHash) {
  const copy = { ...record }
  delete copy.seal
  const seal = crypto
    .createHmac('sha256', `SOVIRA_LOCAL_INTEGRITY_${localDnaHash}`)
    .update(JSON.stringify(copy))
    .digest('hex')
  return { ...copy, seal }
}

function isLocalRecordIntact(record, localDnaHash) {
  if (!record || !record.seal) return false
  const expected = sealLocalRecord(record, localDnaHash).seal
  return expected === record.seal
}

function loadLocalLicenseState(localDnaHash) {
  const filePath = getLicenseStorePath()
  try {
    if (!fs.existsSync(filePath)) return null
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (!isLocalRecordIntact(parsed, localDnaHash)) {
      // Tampered or copied from another PC -> reject local cache cleanly!
      return { tampered: true }
    }
    return parsed
  } catch {
    return null
  }
}

function saveLocalLicenseState(record, localDnaHash) {
  const filePath = getLicenseStorePath()
  const dir = path.dirname(filePath)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  const sealed = sealLocalRecord(record, localDnaHash)
  fs.writeFileSync(filePath, JSON.stringify(sealed, null, 2), 'utf8')
  return sealed
}

function evaluateLocalStatus(localRecord) {
  const now = Date.now()
  // Default Free Launch Mode until server enables PC_DOCTOR_REQUIRE_LICENSE=true
  if (!localRecord || localRecord.tampered || localRecord.status === 'free_edition') {
    return {
      status: 'free_edition',
      monetizationActive: false,
      premiumUnlocked: true,
      code: null,
      daysLeft: null,
      graceUntil: null,
      message: 'Sovira PC Doctor Free Edition — All features unlocked • Automatic updates enabled',
    }
  }

  if (localRecord.status === 'licensed' && localRecord.code) {
    const graceMs = localRecord.graceUntil ? new Date(localRecord.graceUntil).getTime() : 0
    const graceValid = graceMs > now
    const graceDaysLeft = Math.max(0, Math.ceil((graceMs - now) / (24 * 60 * 60 * 1000)))

    if (graceValid) {
      return {
        status: 'licensed',
        premiumUnlocked: true,
        code: localRecord.code,
        buyerEmail: localRecord.buyerEmail || null,
        activatedAt: localRecord.activatedAt || null,
        graceUntil: localRecord.graceUntil,
        graceDaysLeft,
        daysLeft: null,
        message: `Lifetime Pro Active (${localRecord.code}) • Offline grace: ${graceDaysLeft}d`,
      }
    }

    return {
      status: 'grace_expired',
      premiumUnlocked: false,
      code: localRecord.code,
      graceUntil: localRecord.graceUntil,
      graceDaysLeft: 0,
      message: '14-day offline grace period expired. Connect briefly to the internet to re-verify your licence.',
    }
  }

  const trialExpMs = localRecord.trialExpiresAt ? new Date(localRecord.trialExpiresAt).getTime() : 0
  const daysLeft = Math.max(0, Math.ceil((trialExpMs - now) / (24 * 60 * 60 * 1000)))
  if (trialExpMs > now) {
    return {
      status: 'trial',
      premiumUnlocked: true,
      code: null,
      trialStartedAt: localRecord.trialStartedAt,
      trialExpiresAt: localRecord.trialExpiresAt,
      daysLeft,
      message: `Free Trial: ${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining — ₦4,000 one-time Lifetime Pro`,
    }
  }

  return {
    status: 'trial_expired',
    premiumUnlocked: false,
    code: null,
    trialStartedAt: localRecord.trialStartedAt,
    trialExpiresAt: localRecord.trialExpiresAt,
    daysLeft: 0,
    message: 'Your 14-day free trial has ended. Enter a Sovira activation code (₦4,000 one-time) to unlock Pro.',
  }
}

async function activateLicenseOnline({ serverUrl, code, hardwareDna }) {
  const base = String(serverUrl || 'https://www.sovira.com.ng').replace(/\/$/, '')
  const res = await fetch(`${base}/api/pc-doctor/license/activate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, hardwareDna }),
    signal: AbortSignal.timeout(10000),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Activation failed (HTTP ${res.status})`)
  }

  const receipt = data.receipt || {}
  const saved = saveLocalLicenseState(
    {
      status: 'licensed',
      code: receipt.code || code,
      buyerEmail: receipt.buyerEmail || null,
      activatedAt: receipt.activatedAt || new Date().toISOString(),
      verifiedAt: receipt.verifiedAt || new Date().toISOString(),
      graceUntil:
        receipt.graceUntil ||
        new Date(Date.now() + OFFLINE_GRACE_DAYS * 24 * 60 * 60 * 1000).toISOString(),
      signature: receipt.signature || null,
    },
    hardwareDna.localDnaHash
  )

  return {
    restored: Boolean(data.restored),
    message: data.message,
    licenseState: evaluateLocalStatus(saved),
  }
}

async function verifyLicenseOnline({ serverUrl, hardwareDna }) {
  const existing = loadLocalLicenseState(hardwareDna.localDnaHash)
  const localEval = evaluateLocalStatus(existing)
  if (!existing || existing.tampered) {
    saveLocalLicenseState(
      {
        status: 'trial',
        trialStartedAt: localEval.trialStartedAt,
        trialExpiresAt: localEval.trialExpiresAt,
      },
      hardwareDna.localDnaHash
    )
  }

  const base = String(serverUrl || 'https://www.sovira.com.ng').replace(/\/$/, '')
  try {
    const res = await fetch(`${base}/api/pc-doctor/license/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: existing && !existing.tampered ? existing.code || '' : '',
        hardwareDna,
      }),
      signal: AbortSignal.timeout(8000),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return localEval

    if (data.status === 'free_edition') {
      const saved = saveLocalLicenseState(
        {
          status: 'free_edition',
          code: null,
          verifiedAt: new Date().toISOString(),
        },
        hardwareDna.localDnaHash
      )
      return evaluateLocalStatus(saved)
    }

    if (data.status === 'licensed' && data.receipt) {
      const saved = saveLocalLicenseState(
        {
          status: 'licensed',
          code: data.receipt.code,
          buyerEmail: data.receipt.buyerEmail || null,
          activatedAt: data.receipt.activatedAt,
          verifiedAt: data.receipt.verifiedAt,
          graceUntil: data.receipt.graceUntil,
          signature: data.receipt.signature,
        },
        hardwareDna.localDnaHash
      )
      return {
        ...evaluateLocalStatus(saved),
        autoRestored: Boolean(data.autoRestored),
      }
    }

    if (data.status === 'locked') {
      const saved = saveLocalLicenseState(
        {
          status: 'trial_expired',
          code: null,
          trialStartedAt: existing?.trialStartedAt || new Date().toISOString(),
          trialExpiresAt: new Date(Date.now() - 1000).toISOString(),
        },
        hardwareDna.localDnaHash
      )
      return {
        ...evaluateLocalStatus(saved),
        message: data.reason || 'Licence locked. Please activate with a valid Sovira key.',
      }
    }

    if (data.status === 'trial' || data.status === 'trial_expired') {
      const saved = saveLocalLicenseState(
        {
          status: data.status,
          code: null,
          trialStartedAt: data.trialStartedAt || new Date().toISOString(),
          trialExpiresAt: data.trialExpiresAt || new Date().toISOString(),
        },
        hardwareDna.localDnaHash
      )
      return evaluateLocalStatus(saved)
    }

    return localEval
  } catch {
    // Offline: honor sealed local 14-day trial or 14-day offline grace period
    return localEval
  }
}

module.exports = {
  getHardwareDna,
  loadLocalLicenseState,
  evaluateLocalStatus,
  activateLicenseOnline,
  verifyLicenseOnline,
}
