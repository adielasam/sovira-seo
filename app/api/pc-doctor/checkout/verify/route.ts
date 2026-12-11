import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import {
  generateLicenseCode,
  UNIT_PRICE_NGN,
  friendlyLicenseDbError,
} from '../../_lib/licensing'

/**
 * POST /api/pc-doctor/checkout/verify
 * Verifies a one-time Paystack payment (₦4,000 × PC quantity) and auto-generates unique licence codes.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const reference = String(body?.reference || '').trim()
    const quantity = Math.max(1, Math.min(200, Number(body?.quantity || 1)))
    const buyerName = String(body?.buyerName || '').trim().slice(0, 100)
    const buyerEmail = String(body?.buyerEmail || '').trim().toLowerCase().slice(0, 120)
    const buyerPhone = String(body?.buyerPhone || '').trim().slice(0, 40)
    const schoolName = String(body?.schoolName || '').trim().slice(0, 120)

    if (!reference) {
      return NextResponse.json({ error: 'Paystack payment reference is required.' }, { status: 400 })
    }

    const admin = createAdminClient()

    // Idempotency: if this payment reference already generated codes, return them safely
    const { data: existing } = await admin
      .from('pc_doctor_licenses')
      .select('code, status, amount_ngn, created_at')
      .eq('payment_reference', reference)

    if (existing && existing.length > 0) {
      return NextResponse.json({
        ok: true,
        codes: existing.map((r) => r.code),
        quantity: existing.length,
        amountNgn: existing.reduce((sum, r) => sum + Number(r.amount_ngn || UNIT_PRICE_NGN), 0),
      })
    }

    const secretKey = process.env.PAYSTACK_SECRET_KEY
    if (!secretKey) {
      return NextResponse.json(
        { error: 'Paystack verification is not configured on the server yet.' },
        { status: 500 }
      )
    }

    const verifyRes = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: {
          Authorization: `Bearer ${secretKey}`,
        },
      }
    )
    const verifyData = await verifyRes.json().catch(() => ({}))

    if (!verifyRes.ok || !verifyData?.status || verifyData?.data?.status !== 'success') {
      return NextResponse.json(
        { error: 'Paystack payment could not be verified as successful.' },
        { status: 400 }
      )
    }

    const paidKobo = Number(verifyData.data.amount || 0)
    const expectedKobo = UNIT_PRICE_NGN * quantity * 100
    if (paidKobo < expectedKobo) {
      return NextResponse.json(
        {
          error: `Paid amount (₦${(paidKobo / 100).toLocaleString()}) is less than required ₦${(
            expectedKobo / 100
          ).toLocaleString()} for ${quantity} PC licence(s).`,
        },
        { status: 400 }
      )
    }

    const paidEmail = String(verifyData.data.customer?.email || buyerEmail || '').trim().toLowerCase()
    const rows = Array.from({ length: quantity }, () => ({
      code: generateLicenseCode(),
      status: 'unused',
      buyer_name: buyerName || null,
      buyer_email: paidEmail || null,
      buyer_phone: buyerPhone || null,
      school_name: schoolName || null,
      payment_method: quantity > 1 ? 'school_pack' : 'paystack',
      payment_reference: reference,
      amount_ngn: UNIT_PRICE_NGN,
      notes: `Auto-generated from verified Paystack payment (${reference})`,
    }))

    const { data: inserted, error: insertErr } = await admin
      .from('pc_doctor_licenses')
      .insert(rows)
      .select('code')

    if (insertErr) {
      return NextResponse.json({ error: friendlyLicenseDbError(insertErr.message) }, { status: 500 })
    }

    return NextResponse.json(
      {
        ok: true,
        codes: (inserted || []).map((r) => r.code),
        quantity: inserted?.length || 0,
        amountNgn: UNIT_PRICE_NGN * quantity,
      },
      { status: 201 }
    )
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Checkout verification failed' },
      { status: 500 }
    )
  }
}
