const fs = require('fs')
const os = require('os')
const path = require('path')
const { DatabaseSync } = require('node:sqlite')

let dbInstance = null
let activeDbPath = null

function resolveDbPath() {
  if (process.env.SOVIRA_PC_DOCTOR_DB_PATH) {
    return path.resolve(process.env.SOVIRA_PC_DOCTOR_DB_PATH)
  }
  const baseDir = process.env.APPDATA || path.join(os.homedir(), '.sovira-pc-doctor')
  return path.join(baseDir, 'SoviraPCDoctor', 'pc-doctor.db')
}

function getDb() {
  if (dbInstance) return dbInstance

  activeDbPath = resolveDbPath()
  const dir = path.dirname(activeDbPath)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }

  const db = new DatabaseSync(activeDbPath)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;

    CREATE TABLE IF NOT EXISTS scan_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scanned_at TEXT NOT NULL,
      health_score INTEGER NOT NULL,
      health_status TEXT NOT NULL,
      cpu_percent INTEGER,
      ram_percent INTEGER,
      disk_free_gb REAL,
      disk_usage_percent INTEGER,
      temp_mb REAL,
      reclaimable_mb REAL,
      payload_json TEXT,
      synced INTEGER NOT NULL DEFAULT 0,
      synced_at TEXT
    );

    CREATE TABLE IF NOT EXISTS clean_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cleaned_at TEXT NOT NULL,
      mode TEXT NOT NULL,
      freed_mb REAL NOT NULL,
      removed_files INTEGER NOT NULL,
      skipped_files INTEGER NOT NULL,
      health_before INTEGER,
      health_after INTEGER,
      summary TEXT NOT NULL,
      details_json TEXT,
      synced INTEGER NOT NULL DEFAULT 0,
      synced_at TEXT
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      level TEXT NOT NULL,
      message TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kv_store (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_scan_history_synced ON scan_history (synced, id DESC);
    CREATE INDEX IF NOT EXISTS idx_clean_logs_synced ON clean_logs (synced, id DESC);
  `)

  dbInstance = db
  return dbInstance
}

function getDbPath() {
  if (!activeDbPath) getDb()
  return activeDbPath
}

function closeDb() {
  if (dbInstance) {
    try {
      dbInstance.close()
    } catch {
      // ignore close errors on shutdown
    }
    dbInstance = null
  }
}

function saveCachedJson(key, value) {
  const db = getDb()
  const now = new Date().toISOString()
  db.prepare(`
    INSERT INTO kv_store (key, value_json, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
  `).run(String(key), JSON.stringify(value ?? null), now)
}

function getCachedJson(key) {
  const db = getDb()
  const row = db.prepare('SELECT value_json FROM kv_store WHERE key = ?').get(String(key))
  if (!row || !row.value_json) return null
  try {
    return JSON.parse(row.value_json)
  } catch {
    return null
  }
}

function saveScanResult(metrics) {
  if (!metrics) return null
  const db = getDb()
  const scannedAt = metrics.scannedAt || new Date().toISOString()
  const info = db
    .prepare(`
      INSERT INTO scan_history (
        scanned_at, health_score, health_status, cpu_percent, ram_percent,
        disk_free_gb, disk_usage_percent, temp_mb, reclaimable_mb, payload_json, synced
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    `)
    .run(
      scannedAt,
      Math.round(Number(metrics.healthScore || 0)),
      String(metrics.healthStatus || 'Unknown'),
      Math.round(Number(metrics.cpuUsagePercent || 0)),
      Math.round(Number(metrics.ramUsagePercent || 0)),
      Number(metrics.diskFreeGb || 0),
      Math.round(Number(metrics.diskUsagePercent || 0)),
      Number(metrics.tempFilesMb || 0),
      Number(metrics.reclaimableTotalMb ?? metrics.reclaimableJunkMb ?? metrics.tempFilesMb ?? 0),
      JSON.stringify(metrics)
    )

  // Keep local DB compact (latest 500 scans)
  db.exec(`
    DELETE FROM scan_history
    WHERE id NOT IN (SELECT id FROM scan_history ORDER BY id DESC LIMIT 500)
  `)

  saveCachedJson('latest_metrics', metrics)
  return Number(info.lastInsertRowid)
}

function saveCleanLog({
  mode = 'clean_junk',
  freedMb = 0,
  removedFiles = 0,
  skippedFiles = 0,
  healthBefore = null,
  healthAfter = null,
  summary = '',
  details = {},
}) {
  const db = getDb()
  const cleanedAt = new Date().toISOString()
  const info = db
    .prepare(`
      INSERT INTO clean_logs (
        cleaned_at, mode, freed_mb, removed_files, skipped_files,
        health_before, health_after, summary, details_json, synced
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    `)
    .run(
      cleanedAt,
      String(mode),
      Number(Number(freedMb || 0).toFixed(1)),
      Math.round(Number(removedFiles || 0)),
      Math.round(Number(skippedFiles || 0)),
      healthBefore === null || healthBefore === undefined ? null : Math.round(Number(healthBefore)),
      healthAfter === null || healthAfter === undefined ? null : Math.round(Number(healthAfter)),
      String(summary || ''),
      JSON.stringify(details || {})
    )

  db.exec(`
    DELETE FROM clean_logs
    WHERE id NOT IN (SELECT id FROM clean_logs ORDER BY id DESC LIMIT 500)
  `)

  return Number(info.lastInsertRowid)
}

function addActivityLog(message, level = 'info') {
  const db = getDb()
  const now = new Date().toISOString()
  db.prepare('INSERT INTO activity_logs (created_at, level, message) VALUES (?, ?, ?)').run(
    now,
    String(level),
    String(message)
  )
  db.exec(`
    DELETE FROM activity_logs
    WHERE id NOT IN (SELECT id FROM activity_logs ORDER BY id DESC LIMIT 200)
  `)
}

function getDashboardHistory() {
  const db = getDb()

  const scanHistory = db
    .prepare(`
      SELECT id, scanned_at AS scannedAt, health_score AS healthScore, health_status AS healthStatus,
             cpu_percent AS cpuPercent, ram_percent AS ramPercent, disk_free_gb AS diskFreeGb,
             disk_usage_percent AS diskUsagePercent, temp_mb AS tempMb, reclaimable_mb AS reclaimableMb,
             synced, synced_at AS syncedAt
      FROM scan_history
      ORDER BY id DESC
      LIMIT 30
    `)
    .all()

  const cleanLogs = db
    .prepare(`
      SELECT id, cleaned_at AS cleanedAt, mode, freed_mb AS freedMb, removed_files AS removedFiles,
             skipped_files AS skippedFiles, health_before AS healthBefore, health_after AS healthAfter,
             summary, synced, synced_at AS syncedAt
      FROM clean_logs
      ORDER BY id DESC
      LIMIT 30
    `)
    .all()

  const activityLog = db
    .prepare(`
      SELECT id, message AS text, level AS type, created_at AS time
      FROM activity_logs
      ORDER BY id DESC
      LIMIT 25
    `)
    .all()

  const totals = db
    .prepare('SELECT COALESCE(SUM(freed_mb), 0) AS totalFreedMb FROM clean_logs')
    .get()

  const pendingScans = db.prepare('SELECT COUNT(*) AS cnt FROM scan_history WHERE synced = 0').get()
  const pendingCleans = db.prepare('SELECT COUNT(*) AS cnt FROM clean_logs WHERE synced = 0').get()

  const lastScanSync = db.prepare('SELECT MAX(synced_at) AS ts FROM scan_history WHERE synced = 1').get()
  const lastCleanSync = db.prepare('SELECT MAX(synced_at) AS ts FROM clean_logs WHERE synced = 1').get()
  const lastSyncedAt = [lastScanSync?.ts, lastCleanSync?.ts].filter(Boolean).sort().pop() || null

  return {
    scanHistory,
    cleanLogs,
    activityLog,
    totalFreedMb: Number(Number(totals?.totalFreedMb || 0).toFixed(1)),
    pendingSyncCount: Number(pendingScans?.cnt || 0) + Number(pendingCleans?.cnt || 0),
    lastSyncedAt,
    dbPath: getDbPath(),
  }
}

function getUnsyncedRecords(limit = 20) {
  const db = getDb()
  const cap = Math.max(1, Math.min(50, Number(limit || 20)))

  const scans = db
    .prepare(`
      SELECT id, scanned_at AS scannedAt, health_score AS healthScore, health_status AS healthStatus,
             cpu_percent AS cpuPercent, ram_percent AS ramPercent, disk_free_gb AS diskFreeGb,
             disk_usage_percent AS diskUsagePercent, temp_mb AS tempMb, reclaimable_mb AS reclaimableMb
      FROM scan_history
      WHERE synced = 0
      ORDER BY id DESC
      LIMIT ?
    `)
    .all(cap)

  const cleanLogs = db
    .prepare(`
      SELECT id, cleaned_at AS cleanedAt, mode, freed_mb AS freedMb, removed_files AS removedFiles,
             skipped_files AS skippedFiles, health_before AS healthBefore, health_after AS healthAfter, summary
      FROM clean_logs
      WHERE synced = 0
      ORDER BY id DESC
      LIMIT ?
    `)
    .all(cap)

  return { scans, cleanLogs }
}

function markRecordsSynced(scanIds = [], cleanLogIds = []) {
  const db = getDb()
  const now = new Date().toISOString()

  if (Array.isArray(scanIds) && scanIds.length > 0) {
    const placeholders = scanIds.map(() => '?').join(',')
    db.prepare(`UPDATE scan_history SET synced = 1, synced_at = ? WHERE id IN (${placeholders})`).run(
      now,
      ...scanIds
    )
  }

  if (Array.isArray(cleanLogIds) && cleanLogIds.length > 0) {
    const placeholders = cleanLogIds.map(() => '?').join(',')
    db.prepare(`UPDATE clean_logs SET synced = 1, synced_at = ? WHERE id IN (${placeholders})`).run(
      now,
      ...cleanLogIds
    )
  }
}

module.exports = {
  getDbPath,
  closeDb,
  saveScanResult,
  saveCleanLog,
  addActivityLog,
  saveCachedJson,
  getCachedJson,
  getDashboardHistory,
  getUnsyncedRecords,
  markRecordsSynced,
}
