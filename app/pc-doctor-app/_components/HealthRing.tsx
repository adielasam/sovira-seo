'use client'

export interface JunkCategory {
  id: string
  label: string
  description: string
  sizeMb: number
  fileCount: number
  safeAutoSelect?: boolean
}

export interface DuplicateFileCopy {
  name: string
  path: string
  sizeMb: number
}

export interface DuplicateGroup {
  hash: string
  name: string
  sizeMb: number
  wastedMb: number
  keepPath: string
  duplicates: DuplicateFileCopy[]
}

export interface StorageFileItem {
  name: string
  path: string
  sizeMb: number
  modifiedAt?: string
}

export interface StorageReport {
  scannedAt: string
  scannedUserFiles: number
  totalJunkMb: number
  totalReclaimableMb: number
  junkCategories: JunkCategory[]
  duplicateFilesCount: number
  duplicateWastedMb: number
  duplicateGroups: DuplicateGroup[]
  oldInstallersMb: number
  oldInstallers: StorageFileItem[]
  largeFiles: StorageFileItem[]
}

export interface PcLocation {
  locatedAt: string
  source: string
  latitude: number | null
  longitude: number | null
  accuracyM?: number | null
  city: string
  region?: string
  country?: string
  isp?: string
  publicIp?: string
  mapsUrl?: string | null
}

export interface PcDna {
  capturedAt: string
  hardwareUuid: string
  biosSerial?: string
  hostname?: string
  cpuModel?: string
  totalRamGb?: number
  diskModel?: string
  macAddress?: string
  localIp?: string
  appsCount: number
  installedApps?: Array<{ name: string; version?: string; publisher?: string }>
}

export interface BatteryThermalInfo {
  hasBattery: boolean
  chargePercent?: number | null
  isCharging?: boolean
  wearPercent?: number | null
  designCapacityMwh?: number | null
  fullChargeCapacityMwh?: number | null
  cpuTempC?: number | null
  shutdownRisk?: boolean
  riskReason?: string | null
}

export interface SecuritySmartInfo {
  diskHealthStatus?: string
  smartPredictFailure?: boolean
  defenderRealtimeEnabled?: boolean | null
  firewallEnabled?: boolean | null
  checkedAt?: string
}

export interface WifiTransferInfo {
  running: boolean
  url?: string | null
  pin?: string | null
  ip?: string | null
  port?: number | null
}

export interface PcMetrics {
  healthScore: number
  healthStatus: 'Healthy' | 'Fair' | 'Critical'
  cpuUsagePercent: number
  cpuCores?: number
  ramUsagePercent: number
  ramUsedGb: number
  ramTotalGb: number
  diskUsagePercent: number
  diskFreeGb: number
  diskTotalGb: number
  startupAppsCount: number
  startupApps?: string[]
  tempFilesCount: number
  tempFilesMb: number
  issues?: string[]
  storageReport?: StorageReport | null
  location?: PcLocation | null
  pcDna?: PcDna | null
  batteryThermal?: BatteryThermalInfo | null
  securitySmart?: SecuritySmartInfo | null
  wifiTransfer?: WifiTransferInfo | null
  scannedAt?: string
  reportedAt?: string
}

export interface PcCommand {
  id: string
  pcId: string
  type: 'scan' | 'clean_junk' | 'restart'
  status: 'pending' | 'running' | 'completed' | 'failed'
  message: string
  result?: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
  completedAt: string | null
}

export interface PcDevice {
  id: string
  name: string
  hostname: string
  osVersion: string
  cpuModel: string
  totalRamGb: number
  pairedAt: string
  lastSeenAt: string
  online: boolean
  metrics: PcMetrics | null
  recentCommands: PcCommand[]
}

export function getScoreColor(score: number | null | undefined) {
  if (score === null || score === undefined) {
    return {
      stroke: '#475569',
      badge: 'bg-slate-800 text-slate-300 border-slate-700',
      label: 'No Scan Yet',
    }
  }
  if (score >= 80) {
    return {
      stroke: '#10b981',
      badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      label: 'Healthy',
    }
  }
  if (score >= 55) {
    return {
      stroke: '#f59e0b',
      badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      label: 'Needs Tune-Up',
    }
  }
  return {
    stroke: '#f43f5e',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    label: 'Critical',
  }
}

export function HealthRing({
  score,
  size = 'sm',
}: {
  score: number | null | undefined
  size?: 'sm' | 'lg'
}) {
  const safeScore =
    typeof score === 'number' ? Math.max(0, Math.min(100, Math.round(score))) : null
  const color = getScoreColor(safeScore)

  const dim = size === 'lg' ? 148 : 68
  const strokeWidth = size === 'lg' ? 12 : 7
  const radius = (dim - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset =
    safeScore === null ? circumference : circumference - (safeScore / 100) * circumference

  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: dim, height: dim }}
    >
      <svg width={dim} height={dim} className="-rotate-90">
        <circle
          cx={dim / 2}
          cy={dim / 2}
          r={radius}
          fill="none"
          stroke="#1e293b"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={dim / 2}
          cy={dim / 2}
          r={radius}
          fill="none"
          stroke={color.stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={`${
            size === 'lg' ? 'text-4xl' : 'text-lg'
          } font-black text-white leading-none`}
        >
          {safeScore === null ? '--' : safeScore}
        </span>
        {size === 'lg' && (
          <span className="text-[11px] uppercase tracking-widest text-slate-400 mt-1 font-semibold">
            / 100 Health
          </span>
        )}
      </div>
    </div>
  )
}
