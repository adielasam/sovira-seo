const fs = require('fs')
const path = require('path')
const os = require('os')

function getConfigPath() {
  const baseDir =
    process.env.APPDATA ||
    path.join(os.homedir(), '.sovira-pc-doctor')
  return path.join(baseDir, 'SoviraPCDoctor', 'agent-config.json')
}

const DEFAULT_CONFIG = {
  serverUrl: process.env.SOVIRA_SERVER_URL || 'https://www.sovira.com.ng',
  pcId: null,
  pcName: null,
  ownerEmail: null,
  deviceToken: null,
  pairedAt: null,
  planTier: null,
  planLabel: null,
  isLifetimePro: false,
  autoStart: true,
}

function loadConfig() {
  const filePath = getConfigPath()
  try {
    if (!fs.existsSync(filePath)) {
      return { ...DEFAULT_CONFIG }
    }
    const raw = fs.readFileSync(filePath, 'utf8')
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT_CONFIG }
  }
}

function saveConfig(partial) {
  const filePath = getConfigPath()
  const dir = path.dirname(filePath)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  const merged = { ...loadConfig(), ...partial }
  fs.writeFileSync(filePath, JSON.stringify(merged, null, 2), 'utf8')
  return merged
}

function clearPairing() {
  return saveConfig({
    pcId: null,
    pcName: null,
    ownerEmail: null,
    deviceToken: null,
    pairedAt: null,
    planTier: null,
    planLabel: null,
    isLifetimePro: false,
  })
}

module.exports = {
  loadConfig,
  saveConfig,
  clearPairing,
  getConfigPath,
}
