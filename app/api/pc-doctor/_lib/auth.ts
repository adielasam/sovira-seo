import crypto from 'crypto'
import { createAdminClient } from '@/lib/supabase/server'

export const ONLINE_THRESHOLD_MS = 135 * 1000 // Online if heartbeat seen within last 2m 15s
export const PAIRING_TTL_MS = 15 * 60 * 1000 // 15-minute expiry for pairing codes
export const OWNER_PRO_FOREVER_EMAIL = 'adielasam2015@gmail.com'
export const OWNER_PRO_FOREVER_USER_ID = 'f6e15a16-757b-4fa6-8b71-56254ebddfc5'

export interface PcDoctorAccountPlan {
  tier: 'pro_lifetime' | 'pro' | 'free'
  label: string
  isLifetime: boolean
  expiresAt: null
}

export function isLifetimeProAccount(email?: string | null, userId?: string | null): boolean {
  const normalizedEmail = String(email || '').trim().toLowerCase()
  const normalizedId = String(userId || '').trim().toLowerCase()
  return (
    normalizedEmail === OWNER_PRO_FOREVER_EMAIL ||
    normalizedId === OWNER_PRO_FOREVER_USER_ID
  )
}

export function resolvePcDoctorPlan(email?: string | null, userId?: string | null): PcDoctorAccountPlan {
  if (isLifetimeProAccount(email, userId)) {
    return { tier: 'pro_lifetime', label: 'Pro Forever', isLifetime: true, expiresAt: null }
  }
  return { tier: 'pro', label: 'Sovira PC Doctor', isLifetime: false, expiresAt: null }
}

const PAIRING_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function generatePairingCode(): string {
  const bytes = crypto.randomBytes(6)
  let raw = ''
  for (let i = 0; i < 6; i++) {
    raw += PAIRING_ALPHABET[bytes[i] % PAIRING_ALPHABET.length]
  }
  return `${raw.slice(0, 3)}-${raw.slice(3, 6)}`
}

export function normalizePairingCode(input: string): string {
  const raw = String(input || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
  if (raw.length === 6 && !raw.includes('-')) {
    return `${raw.slice(0, 3)}-${raw.slice(3, 6)}`
  }
  return raw
}

export function generateDeviceToken(): string {
  return `svd_${crypto.randomBytes(32).toString('hex')}`
}

export function hashDeviceToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export interface PcDeviceRow {
  id: string
  user_id: string
  name: string
  hostname: string
  os_version: string
  cpu_model: string
  total_ram_gb: number | null
  metrics: Record<string, unknown> | null
  paired_at: string
  last_seen_at: string
}

export interface PcCommandRow {
  id: string
  pc_id: string
  user_id: string
  type: 'scan' | 'clean_junk' | 'restart'
  status: 'pending' | 'running' | 'completed' | 'failed'
  message: string
  result: Record<string, unknown> | null
  created_at: string
  updated_at: string
  completed_at: string | null
}

export function serializePc(pc: PcDeviceRow, commands: PcCommandRow[] = []) {
  const lastSeenMs = pc.last_seen_at ? new Date(pc.last_seen_at).getTime() : 0
  const online = Boolean(lastSeenMs && Date.now() - lastSeenMs <= ONLINE_THRESHOLD_MS)
  const recentCommands = commands
    .filter((c) => c.pc_id === pc.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 15)
    .map((c) => ({
      id: c.id,
      pcId: c.pc_id,
      type: c.type,
      status: c.status,
      message: c.message,
      result: c.result,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
      completedAt: c.completed_at,
    }))

  return {
    id: pc.id,
    name: pc.name,
    hostname: pc.hostname,
    osVersion: pc.os_version,
    cpuModel: pc.cpu_model,
    totalRamGb: Number(pc.total_ram_gb || 0),
    pairedAt: pc.paired_at,
    lastSeenAt: pc.last_seen_at,
    online,
    metrics: pc.metrics || null,
    recentCommands,
  }
}

export async function authenticateAgent(req: Request) {
  const deviceToken = (req.headers.get('x-device-token') || '').trim()
  if (!deviceToken) {
    return { error: 'Device not paired. Enter owner pairing code first.', status: 401, pc: null }
  }

  const admin = createAdminClient()
  const tokenHash = hashDeviceToken(deviceToken)

  const { data: pc, error } = await admin
    .from('pc_doctor_devices')
    .select('id, user_id, name, hostname, os_version, cpu_model, total_ram_gb, metrics, paired_at, last_seen_at')
    .eq('device_token_hash', tokenHash)
    .maybeSingle()

  if (error) {
    return { error: friendlyDbError(error.message), status: 500, pc: null }
  }
  if (!pc) {
    return { error: 'Invalid or unpaired device token.', status: 401, pc: null }
  }

  return { error: null, status: 200, pc: pc as PcDeviceRow }
}

export function friendlyDbError(message: string): string {
  if (message.includes('pc_doctor_') && (message.includes('does not exist') || message.includes('schema cache'))) {
    return 'PC Doctor tables are not initialized yet. Run supabase_pc_doctor_schema.sql in your Supabase SQL Editor.'
  }
  return message || 'Database error'
}
