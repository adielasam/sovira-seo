import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import {
  normalizePairingCode,
  generateDeviceToken,
  hashDeviceToken,
  friendlyDbError,
  resolvePcDoctorPlan,
} from '../../_lib/auth'

// Owner must physically enter the unique pairing code on the Windows PC first.
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const normalizedCode = normalizePairingCode(body?.code || '')
    const hostname = String(body?.hostname || 'Windows-PC').trim().slice(0, 80)
    const osVersion = String(body?.osVersion || 'Windows').trim().slice(0, 120)
    const cpuModel = String(body?.cpuModel || 'Unknown CPU').trim().slice(0, 120)
    const totalRamGb = Number(body?.totalRamGb || 0)

    if (!normalizedCode) {
      return NextResponse.json({ error: 'Pairing code is required.' }, { status: 400 })
    }

    const admin = createAdminClient()

    const { data: pairing, error: findErr } = await admin
      .from('pc_doctor_pairing_codes')
      .select('id, user_id, code, label, expires_at, used_at')
      .eq('code', normalizedCode)
      .maybeSingle()

    if (findErr) {
      return NextResponse.json({ error: friendlyDbError(findErr.message) }, { status: 500 })
    }

    if (!pairing || pairing.used_at) {
      return NextResponse.json(
        { error: 'Invalid or already used pairing code. Generate a fresh code on your phone.' },
        { status: 400 }
      )
    }

    if (new Date(pairing.expires_at).getTime() < Date.now()) {
      return NextResponse.json(
        { error: 'This pairing code has expired. Generate a new code on your dashboard.' },
        { status: 400 }
      )
    }

    const deviceToken = generateDeviceToken()
    const deviceTokenHash = hashDeviceToken(deviceToken)
    const pcName = pairing.label || hostname
    const nowIso = new Date().toISOString()

    // Mark pairing code used atomically (prevents double-use race)
    const { data: claimedCode, error: claimErr } = await admin
      .from('pc_doctor_pairing_codes')
      .update({ used_at: nowIso })
      .eq('id', pairing.id)
      .is('used_at', null)
      .select('id')
      .maybeSingle()

    if (claimErr || !claimedCode) {
      return NextResponse.json(
        { error: 'This pairing code was already used. Generate a new one.' },
        { status: 400 }
      )
    }

    const { data: newPc, error: createErr } = await admin
      .from('pc_doctor_devices')
      .insert({
        user_id: pairing.user_id,
        name: pcName,
        hostname,
        os_version: osVersion,
        cpu_model: cpuModel,
        total_ram_gb: totalRamGb,
        device_token_hash: deviceTokenHash,
        paired_at: nowIso,
        last_seen_at: nowIso,
      })
      .select('id, name')
      .single()

    if (createErr || !newPc) {
      return NextResponse.json(
        { error: friendlyDbError(createErr?.message || 'Failed to register PC') },
        { status: 500 }
      )
    }

    await admin
      .from('pc_doctor_pairing_codes')
      .update({ pc_id: newPc.id })
      .eq('id', pairing.id)

    // Fetch owner email for display in the Windows Electron agent
    const { data: ownerData } = await admin.auth.admin.getUserById(pairing.user_id)
    const ownerEmail = ownerData?.user?.email || 'Owner'
    const accountPlan = resolvePcDoctorPlan(ownerEmail, pairing.user_id)

    return NextResponse.json(
      {
        pcId: newPc.id,
        pcName: newPc.name,
        ownerEmail,
        deviceToken,
        accountPlan,
      },
      { status: 201 }
    )
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected pairing error' },
      { status: 500 }
    )
  }
}
