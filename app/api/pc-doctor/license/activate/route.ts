import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import {
  normalizeLicenseCode,
  computeHardwareDnaHashes,
  isSameHardwareDna,
  createOfflineLicenseReceipt,
  friendlyLicenseDbError,
  type HardwareDnaInput,
} from '../../_lib/licensing'

/**
 * POST /api/pc-doctor/license/activate
 * Locks a creator-issued / Paystack-issued activation code strictly to one PC's Hardware DNA.
 * - Same code on a 2nd PC -> REJECTED (403)
 * - Same code on the SAME PC after format/reinstall -> RESTORED FREE (200)
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const code = normalizeLicenseCode(body?.code || '')
    const hardwareDna: HardwareDnaInput =
      body?.hardwareDna && typeof body.hardwareDna === 'object' ? body.hardwareDna : {}

    if (!code || code.length < 8) {
      return NextResponse.json(
        { error: 'Please enter a valid Sovira activation code (e.g. SOV-XXXX-XXXX-XXXX).' },
        { status: 400 }
      )
    }

    const { coreHash } = computeHardwareDnaHashes(hardwareDna)
    if (!coreHash) {
      return NextResponse.json(
        { error: 'Could not verify this PC Hardware DNA. Please restart the app and try again.' },
        { status: 400 }
      )
    }

    const admin = createAdminClient()
    const { data: license, error: findErr } = await admin
      .from('pc_doctor_licenses')
      .select('*')
      .eq('code', code)
      .maybeSingle()

    if (findErr) {
      return NextResponse.json({ error: friendlyLicenseDbError(findErr.message) }, { status: 500 })
    }

    if (!license) {
      return NextResponse.json(
        { error: 'Invalid activation code. Please check the code from your receipt or WhatsApp message.' },
        { status: 404 }
      )
    }

    if (license.status === 'revoked') {
      return NextResponse.json(
        { error: 'This activation code has been revoked. Contact Sovira Support on WhatsApp (+234 816 233 7303).' },
        { status: 403 }
      )
    }

    const nowIso = new Date().toISOString()
    const dnaPreview = {
      hardwareUuid: hardwareDna.hardwareUuid || '',
      diskSerial: hardwareDna.diskSerial || hardwareDna.biosSerial || '',
      macAddress: hardwareDna.macAddress || '',
      hostname: hardwareDna.hostname || 'Windows-PC',
      osVersion: hardwareDna.osVersion || 'Windows',
      cpuModel: hardwareDna.cpuModel || '',
      totalRamGb: Number(hardwareDna.totalRamGb || 0),
    }

    // CASE 1: Already used -> check whether it's the SAME PC (reinstall/format) or a DIFFERENT PC
    if (license.status === 'used') {
      const samePc = isSameHardwareDna(
        license.hardware_dna_hash,
        license.hardware_dna_preview,
        hardwareDna
      )

      if (!samePc) {
        return NextResponse.json(
          {
            error:
              'This activation code is already locked to another PC. Each ₦4,000 licence works on 1 PC only. Message Sovira Support (+234 816 233 7303) if you need an admin transfer.',
            codeAlreadyBound: true,
          },
          { status: 403 }
        )
      }

      // Same PC after format/reinstall -> restore licence free!
      await admin
        .from('pc_doctor_licenses')
        .update({
          last_verified_at: nowIso,
          hardware_dna_preview: dnaPreview,
        })
        .eq('id', license.id)

      const receipt = createOfflineLicenseReceipt({
        code: license.code,
        dnaHash: license.hardware_dna_hash,
        buyerEmail: license.buyer_email,
        activatedAt: license.activated_at || nowIso,
      })

      return NextResponse.json({
        ok: true,
        restored: true,
        message: 'Welcome back! Hardware DNA recognized — your Lifetime Pro licence has been restored free.',
        receipt,
      })
    }

    // CASE 2: Unused -> atomically lock to this PC's Hardware DNA
    const { data: locked, error: lockErr } = await admin
      .from('pc_doctor_licenses')
      .update({
        status: 'used',
        hardware_dna_hash: coreHash,
        hardware_dna_preview: dnaPreview,
        activated_at: nowIso,
        last_verified_at: nowIso,
      })
      .eq('id', license.id)
      .eq('status', 'unused')
      .select('*')
      .maybeSingle()

    if (lockErr || !locked) {
      return NextResponse.json(
        { error: 'This code was just activated on another PC. Each code is valid for 1 PC only.' },
        { status: 409 }
      )
    }

    // Mark trial record as converted if this PC had a trial
    await admin
      .from('pc_doctor_trials')
      .update({ converted_license_code: locked.code, last_seen_at: nowIso })
      .eq('hardware_dna_hash', coreHash)

    const receipt = createOfflineLicenseReceipt({
      code: locked.code,
      dnaHash: coreHash,
      buyerEmail: locked.buyer_email,
      activatedAt: nowIso,
    })

    return NextResponse.json({
      ok: true,
      restored: false,
      message: 'Sovira PC Doctor Lifetime Pro activated and locked securely to this PC!',
      receipt,
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Activation error' },
      { status: 500 }
    )
  }
}
