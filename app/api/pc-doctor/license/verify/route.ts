import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import {
  normalizeLicenseCode,
  computeHardwareDnaHashes,
  isSameHardwareDna,
  createOfflineLicenseReceipt,
  TRIAL_DAYS,
  friendlyLicenseDbError,
  type HardwareDnaInput,
} from '../../_lib/licensing'

/**
 * POST /api/pc-doctor/license/verify
 * Called on app launch + periodically while online:
 * - Verifies active licence code (or auto-recovers licence by Hardware DNA after reinstall/format!)
 * - Tracks server-side 14-day hardware-bound trial so reinstalling cannot reset the trial clock.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const code = body?.code ? normalizeLicenseCode(body.code) : ''
    const hardwareDna: HardwareDnaInput =
      body?.hardwareDna && typeof body.hardwareDna === 'object' ? body.hardwareDna : {}

    const { coreHash } = computeHardwareDnaHashes(hardwareDna)
    if (!coreHash) {
      return NextResponse.json({ error: 'Hardware DNA required.' }, { status: 400 })
    }

    const admin = createAdminClient()
    const now = Date.now()
    const nowIso = new Date(now).toISOString()
    const requireLicense = process.env.PC_DOCTOR_REQUIRE_LICENSE === 'true'

    // FREE LAUNCH MODE (default until creator sets PC_DOCTOR_REQUIRE_LICENSE=true in Vercel)
    if (!requireLicense && !code) {
      // Best-effort anonymous install count tracking for Creator Admin analytics (non-blocking)
      try {
        const { data: existing } = await admin
          .from('pc_doctor_trials')
          .select('id')
          .eq('hardware_dna_hash', coreHash)
          .maybeSingle()

        if (!existing) {
          const expiresAt = new Date(now + TRIAL_DAYS * 24 * 60 * 60 * 1000).toISOString()
          await admin.from('pc_doctor_trials').insert({
            hardware_dna_hash: coreHash,
            hostname: hardwareDna.hostname || 'Windows-PC',
            os_version: hardwareDna.osVersion || 'Windows',
            hardware_dna_preview: hardwareDna,
            trial_started_at: nowIso,
            trial_expires_at: expiresAt,
            last_seen_at: nowIso,
          })
        } else {
          await admin
            .from('pc_doctor_trials')
            .update({ last_seen_at: nowIso, hostname: hardwareDna.hostname || 'Windows-PC' })
            .eq('id', existing.id)
        }
      } catch {
        // Never block Free Edition users even if SQL table isn't initialized yet
      }

      return NextResponse.json({
        status: 'free_edition',
        monetizationActive: false,
        premiumUnlocked: true,
        message: 'Sovira PC Doctor Free Edition — all features unlocked!',
      })
    }

    // 1. Check explicit code if supplied
    if (code) {
      const { data: lic, error } = await admin
        .from('pc_doctor_licenses')
        .select('*')
        .eq('code', code)
        .maybeSingle()

      if (error) {
        return NextResponse.json({ error: friendlyLicenseDbError(error.message) }, { status: 500 })
      }

      if (!lic || lic.status === 'revoked') {
        return NextResponse.json({
          status: 'locked',
          reason: lic?.status === 'revoked' ? 'Licence revoked by administrator.' : 'Invalid licence key.',
        })
      }

      if (lic.status === 'used' && isSameHardwareDna(lic.hardware_dna_hash, lic.hardware_dna_preview, hardwareDna)) {
        await admin
          .from('pc_doctor_licenses')
          .update({ last_verified_at: nowIso })
          .eq('id', lic.id)

        const receipt = createOfflineLicenseReceipt({
          code: lic.code,
          dnaHash: lic.hardware_dna_hash,
          buyerEmail: lic.buyer_email,
          activatedAt: lic.activated_at || nowIso,
        })
        return NextResponse.json({ status: 'licensed', receipt })
      }

      // Admin reset transfer or bound to another PC
      return NextResponse.json({
        status: 'locked',
        reason:
          lic.status === 'unused'
            ? 'This licence was reset for transfer. Re-enter your activation code if you want to bind it here.'
            : 'This licence is bound to a different PC.',
      })
    }

    // 2. Auto-detect existing Lifetime Licence by Hardware DNA (seamless post-format restore!)
    const { data: dnaLicense, error: dnaErr } = await admin
      .from('pc_doctor_licenses')
      .select('*')
      .eq('hardware_dna_hash', coreHash)
      .eq('status', 'used')
      .maybeSingle()

    if (dnaErr) {
      return NextResponse.json({ error: friendlyLicenseDbError(dnaErr.message) }, { status: 500 })
    }

    if (dnaLicense) {
      await admin
        .from('pc_doctor_licenses')
        .update({ last_verified_at: nowIso })
        .eq('id', dnaLicense.id)

      const receipt = createOfflineLicenseReceipt({
        code: dnaLicense.code,
        dnaHash: dnaLicense.hardware_dna_hash,
        buyerEmail: dnaLicense.buyer_email,
        activatedAt: dnaLicense.activated_at || nowIso,
      })
      return NextResponse.json({
        status: 'licensed',
        autoRestored: true,
        receipt,
      })
    }

    // 3. Otherwise check or start server-tracked 14-day hardware trial
    const { data: existingTrial, error: trialErr } = await admin
      .from('pc_doctor_trials')
      .select('*')
      .eq('hardware_dna_hash', coreHash)
      .maybeSingle()

    if (trialErr) {
      return NextResponse.json({ error: friendlyLicenseDbError(trialErr.message) }, { status: 500 })
    }

    let trial = existingTrial
    if (!trial) {
      const expiresAt = new Date(now + TRIAL_DAYS * 24 * 60 * 60 * 1000).toISOString()
      const { data: created } = await admin
        .from('pc_doctor_trials')
        .insert({
          hardware_dna_hash: coreHash,
          hostname: hardwareDna.hostname || 'Windows-PC',
          os_version: hardwareDna.osVersion || 'Windows',
          hardware_dna_preview: hardwareDna,
          trial_started_at: nowIso,
          trial_expires_at: expiresAt,
          last_seen_at: nowIso,
        })
        .select('*')
        .single()
      trial = created
    } else {
      await admin
        .from('pc_doctor_trials')
        .update({
          last_seen_at: nowIso,
          hostname: hardwareDna.hostname || trial.hostname,
        })
        .eq('id', trial.id)
    }

    const expiresMs = trial?.trial_expires_at ? new Date(trial.trial_expires_at).getTime() : 0
    const daysLeft = Math.max(0, Math.ceil((expiresMs - now) / (24 * 60 * 60 * 1000)))

    if (expiresMs > now) {
      return NextResponse.json({
        status: 'trial',
        trialStartedAt: trial.trial_started_at,
        trialExpiresAt: trial.trial_expires_at,
        daysLeft,
      })
    }

    return NextResponse.json({
      status: 'trial_expired',
      trialStartedAt: trial?.trial_started_at || null,
      trialExpiresAt: trial?.trial_expires_at || null,
      daysLeft: 0,
      reason: 'Your 14-day free trial has ended. Activate Sovira PC Doctor with a one-time ₦4,000 licence key.',
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Verification error' },
      { status: 500 }
    )
  }
}
