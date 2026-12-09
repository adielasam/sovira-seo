import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { authenticateAgent } from '../../_lib/auth'

export async function GET(req: Request) {
  try {
    const auth = await authenticateAgent(req)
    if (auth.error || !auth.pc) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const nowIso = new Date().toISOString()
    const admin = createAdminClient()

    await admin
      .from('pc_doctor_devices')
      .update({ last_seen_at: nowIso })
      .eq('id', auth.pc.id)

    const { data: pending } = await admin
      .from('pc_doctor_commands')
      .select('id, type, status, message, result, created_at')
      .eq('pc_id', auth.pc.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: true })

    if (pending && pending.length > 0) {
      const ids = pending.map((c) => c.id)
      await admin
        .from('pc_doctor_commands')
        .update({
          status: 'running',
          message: `Executing on ${auth.pc.name}...`,
          updated_at: nowIso,
        })
        .in('id', ids)
    }

    return NextResponse.json({ commands: pending || [] })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected poll error' },
      { status: 500 }
    )
  }
}
