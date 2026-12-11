import crypto from 'crypto'
import { createAdminClient } from '@/lib/supabase/server'

export const UNIT_PRICE_NGN = 4000
export const TRIAL_DAYS = 14
export const OFFLINE_GRACE_DAYS = 14

const LICENSE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

const DEFAULT_ADMIN_EMAILS = ['adielasam2015@gmail.com']

export function generateLicenseCode(): string {
  const bytes = crypto.randomBytes(12)
  let raw = ''
  for (let i = 0; i < 12; i++) {
    raw += LICENSE_ALPHABET[bytes[i] % LICENSE_ALPHABET.length]
  }
  return `SOV-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`
}

export function normalizeLicenseCode(input: string): string {
  const cleaned = String(input || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
  if (cleaned.startsWith('SOV') && cleaned.length === 15) {
    return `SOV-${cleaned.slice(3, 7)}-${cleaned.slice(7, 11)}-${cleaned.slice(11, 15)}`
  }
  return String(input || '').trim().toUpperCase()
}

export interface HardwareDnaInput {
  hardwareUuid?: string
  diskSerial?: string
  biosSerial?: string
  macAddress?: string
  hostname?: string
  osVersion?: string
  cpuModel?: string
  totalRamGb?: number
}

function cleanPart(v?: string): string {
  const s = String(v || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ')
  if (!s || s === 'UNAVAILABLE' || s === 'TO BE FILLED BY O.E.M.' || s === 'DEFAULT STRING') {
    return ''
  }
  return s
}

/**
 * Deterministic Hardware DNA hash bound to Motherboard UUID + Disk Serial + MAC.
 * Uses Motherboard UUID + Disk Serial as core identity so reinstalling Windows on the SAME PC
 * restores the licence automatically even if network adapter changes.
 */
export function computeHardwareDnaHashes(dna: HardwareDnaInput) {
  const uuid = cleanPart(dna.hardwareUuid)
  const disk = cleanPart(dna.diskSerial || dna.biosSerial)
  const mac = cleanPart(dna.macAddress)

  const coreSeed = [uuid, disk].filter(Boolean).join('|') || [mac, cleanPart(dna.hostname)].filter(Boolean).join('|')
  const fullSeed = [uuid, disk, mac].filter(Boolean).join('|') || coreSeed

  if (!coreSeed) {
    return { fullHash: '', coreHash: '' }
  }

  return {
    fullHash: crypto.createHash('sha256').update(`SOVIRA_DNA_FULL:${fullSeed}`).digest('hex'),
    coreHash: crypto.createHash('sha256').update(`SOVIRA_DNA_CORE:${coreSeed}`).digest('hex'),
  }
}

export function isSameHardwareDna(
  storedHash: string | null | undefined,
  storedPreview: Record<string, unknown> | null | undefined,
  incoming: HardwareDnaInput
): boolean {
  if (!storedHash) return false
  const { fullHash, coreHash } = computeHardwareDnaHashes(incoming)
  if (!fullHash && !coreHash) return false
  if (storedHash === fullHash || storedHash === coreHash) return true

  // Also check stored preview's coreHash for seamless post-format match when MAC changes
  if (storedPreview && typeof storedPreview === 'object') {
    const prev = computeHardwareDnaHashes({
      hardwareUuid: String(storedPreview.hardwareUuid || ''),
      diskSerial: String(storedPreview.diskSerial || storedPreview.biosSerial || ''),
      macAddress: String(storedPreview.macAddress || ''),
      hostname: String(storedPreview.hostname || ''),
    })
    if (prev.coreHash && coreHash && prev.coreHash === coreHash) {
      return true
    }
  }
  return false
}

function getSigningSecret(): string {
  return (
    process.env.PC_DOCTOR_LICENSE_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'sovira-pc-doctor-license-signing-key'
  )
}

export function createOfflineLicenseReceipt(params: {
  code: string
  dnaHash: string
  buyerEmail?: string | null
  activatedAt: string
}) {
  const now = Date.now()
  const graceUntil = new Date(now + OFFLINE_GRACE_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const payload = {
    code: params.code,
    dnaHash: params.dnaHash,
    buyerEmail: params.buyerEmail || null,
    activatedAt: params.activatedAt,
    verifiedAt: new Date(now).toISOString(),
    graceUntil,
  }
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(JSON.stringify(payload))
    .digest('hex')
  return { ...payload, signature }
}

export async function isCreatorAdmin(user: { id: string; email?: string | null } | null): Promise<boolean> {
  if (!user || !user.email) return false
  const email = user.email.trim().toLowerCase()
  const envAdmins = (process.env.PC_DOCTOR_ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)

  if (DEFAULT_ADMIN_EMAILS.includes(email) || envAdmins.includes(email)) {
    return true
  }

  try {
    const admin = createAdminClient()
    const { data } = await admin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()
    return data?.role === 'admin'
  } catch {
    return false
  }
}

export function friendlyLicenseDbError(message: string): string {
  if (
    message.includes('pc_doctor_licenses') ||
    message.includes('pc_doctor_trials')
  ) {
    if (message.includes('does not exist') || message.includes('schema cache')) {
      return 'Licensing tables not initialized yet. Run supabase_pc_doctor_v140_licensing.sql in Supabase SQL Editor.'
    }
  }
  return message || 'Database error'
}
