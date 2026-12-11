import { NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import {
  isCreatorAdmin,
  generateLicenseCode,
  UNIT_PRICE_NGN,
  friendlyLicenseDbError,
} from '../../_lib/licensing'

async function requireAdminUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { user: null, status: 401, error: 'Please log in with your Sovira creator account.' }
  }
  const ok = await isCreatorAdmin(user)
  if (!ok) {
    return { user: null, status: 403, error: 'Creator admin access required.' }
  }
  return { user, status: 200, error: null }
}

export async function GET(req: Request) {
  try {
    const auth = await requireAdminUser()
    if (!auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const { searchParams } = new URL(req.url)
    const q = (searchParams.get('q') || '').trim().toLowerCase()
    const statusFilter = (searchParams.get('status') || 'all').trim().toLowerCase()

    const admin = createAdminClient()

    const [licRes, trialRes] = await Promise.all([
      admin
        .from('pc_doctor_licenses')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500),
      admin
        .from('pc_doctor_trials')
        .select('*')
        .order('last_seen_at', { ascending: false })
        .limit(300),
    ])

    if (licRes.error) {
      return NextResponse.json(
        { error: friendlyLicenseDbError(licRes.error.message) },
        { status: 500 }
      )
    }

    const allLicenses = licRes.data || []
    const allTrials = trialRes.data || []

    const activeLicenses = allLicenses.filter((l) => l.status === 'used')
    const unusedLicenses = allLicenses.filter((l) => l.status === 'unused')
    const revokedLicenses = allLicenses.filter((l) => l.status === 'revoked')
    const paidRevenueNgn = allLicenses
      .filter((l) => l.status !== 'revoked')
      .reduce((sum, l) => sum + Number(l.amount_ngn || UNIT_PRICE_NGN), 0)

    const filteredLicenses = allLicenses.filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false
      if (!q) return true
      const hay = [
        l.code,
        l.buyer_name,
        l.buyer_email,
        l.buyer_phone,
        l.school_name,
        l.payment_method,
        l.hardware_dna_preview?.hostname,
        l.hardware_dna_preview?.hardwareUuid,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })

    const filteredTrials = allTrials.filter((t) => {
      if (!q) return true
      const hay = [t.hostname, t.os_version, t.hardware_dna_hash, t.converted_license_code]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })

    return NextResponse.json({
      stats: {
        totalCodes: allLicenses.length,
        activeActivations: activeLicenses.length,
        unusedCodes: unusedLicenses.length,
        revokedCodes: revokedLicenses.length,
        paidRevenueNgn,
        totalTrials: allTrials.length,
        activeTrials: allTrials.filter(
          (t) => !t.converted_license_code && new Date(t.trial_expires_at).getTime() > Date.now()
        ).length,
      },
      licenses: filteredLicenses,
      trials: filteredTrials,
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Admin load failed' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requireAdminUser()
    if (!auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const body = await req.json().catch(() => ({}))
    const quantity = Math.max(1, Math.min(200, Number(body?.quantity || 1)))
    const buyerName = String(body?.buyerName || '').trim().slice(0, 100) || null
    const buyerEmail = String(body?.buyerEmail || '').trim().toLowerCase().slice(0, 120) || null
    const buyerPhone = String(body?.buyerPhone || '').trim().slice(0, 40) || null
    const schoolName = String(body?.schoolName || '').trim().slice(0, 120) || null
    const paymentMethod = ['paystack', 'bank_transfer', 'admin_manual', 'school_pack'].includes(
      body?.paymentMethod
    )
      ? body.paymentMethod
      : quantity > 1
      ? 'school_pack'
      : 'bank_transfer'
    const amountNgn = Math.max(0, Number(body?.amountNgn ?? UNIT_PRICE_NGN))
    const notes = String(body?.notes || '').trim().slice(0, 250) || null

    const rows = Array.from({ length: quantity }, () => ({
      code: generateLicenseCode(),
      status: 'unused',
      buyer_name: buyerName,
      buyer_email: buyerEmail,
      buyer_phone: buyerPhone,
      school_name: schoolName,
      payment_method: paymentMethod,
      amount_ngn: amountNgn,
      notes,
    }))

    const admin = createAdminClient()
    const { data, error } = await admin
      .from('pc_doctor_licenses')
      .insert(rows)
      .select('*')

    if (error) {
      return NextResponse.json({ error: friendlyLicenseDbError(error.message) }, { status: 500 })
    }

    return NextResponse.json(
      {
        ok: true,
        codes: (data || []).map((r) => r.code),
        licenses: data || [],
      },
      { status: 201 }
    )
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Code generation failed' },
      { status: 500 }
    )
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await requireAdminUser()
    if (!auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const body = await req.json().catch(() => ({}))
    const id = String(body?.id || '').trim()
    const action = String(body?.action || '').trim()

    if (!id || !['revoke', 'unrevoke', 'reset_transfer'].includes(action)) {
      return NextResponse.json({ error: 'Invalid license id or action.' }, { status: 400 })
    }

    const admin = createAdminClient()
    let patch: Record<string, unknown> = {}

    if (action === 'revoke') {
      patch = { status: 'revoked' }
    } else if (action === 'unrevoke') {
      patch = { status: 'unused', hardware_dna_hash: null, hardware_dna_preview: null, activated_at: null }
    } else if (action === 'reset_transfer') {
      patch = {
        status: 'unused',
        hardware_dna_hash: null,
        hardware_dna_preview: null,
        activated_at: null,
        notes: `Admin reset for PC transfer on ${new Date().toISOString().slice(0, 10)}`,
      }
    }

    const { data, error } = await admin
      .from('pc_doctor_licenses')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single()

    if (error) {
      return NextResponse.json({ error: friendlyLicenseDbError(error.message) }, { status: 500 })
    }

    return NextResponse.json({ ok: true, license: data })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Update failed' },
      { status: 500 }
    )
  }
}
