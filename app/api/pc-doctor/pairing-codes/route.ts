import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generatePairingCode, PAIRING_TTL_MS, friendlyDbError } from '../_lib/auth'

export async function POST(req: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Authentication required. Please log in.' }, { status: 401 })
    }

    const body = await req.json().catch(() => ({}))
    const label = String(body?.label || '').trim().slice(0, 60) || null
    const expiresAt = new Date(Date.now() + PAIRING_TTL_MS).toISOString()

    // Retry up to 3 times on the rare chance of a code collision
    for (let attempt = 0; attempt < 3; attempt++) {
      const code = generatePairingCode()
      const { data, error } = await supabase
        .from('pc_doctor_pairing_codes')
        .insert({
          user_id: user.id,
          code,
          label,
          expires_at: expiresAt,
        })
        .select('code, label, expires_at')
        .single()

      if (!error && data) {
        return NextResponse.json(
          {
            code: data.code,
            label: data.label,
            expiresAt: data.expires_at,
          },
          { status: 201 }
        )
      }

      if (error && !error.message.includes('duplicate')) {
        return NextResponse.json({ error: friendlyDbError(error.message) }, { status: 500 })
      }
    }

    return NextResponse.json({ error: 'Could not generate a unique pairing code. Please try again.' }, { status: 500 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
