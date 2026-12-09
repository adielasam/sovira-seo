import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { authenticateAgent, friendlyDbError } from '../../../../_lib/auth'

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: commandId } = await context.params
    const auth = await authenticateAgent(req)
    if (auth.error || !auth.pc) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const body = await req.json().catch(() => ({}))
    const status = body?.status === 'failed' ? 'failed' : 'completed'
    const message = String(body?.message || '').slice(0, 300) ||
      (status === 'completed' ? 'Completed successfully' : 'Command failed')
    const result = body?.result ?? null
    const updatedMetrics = body?.metrics && typeof body.metrics === 'object' ? body.metrics : null
    const nowIso = new Date().toISOString()

    const admin = createAdminClient()

    const { data: updated, error: cmdErr } = await admin
      .from('pc_doctor_commands')
      .update({
        status,
        message,
        result,
        updated_at: nowIso,
        completed_at: nowIso,
      })
      .eq('id', commandId)
      .eq('pc_id', auth.pc.id)
      .select('id')
      .maybeSingle()

    if (cmdErr) {
      return NextResponse.json({ error: friendlyDbError(cmdErr.message) }, { status: 500 })
    }
    if (!updated) {
      return NextResponse.json({ error: 'Command not found.' }, { status: 404 })
    }

    if (updatedMetrics) {
      await admin
        .from('pc_doctor_devices')
        .update({
          last_seen_at: nowIso,
          metrics: { ...updatedMetrics, reportedAt: nowIso },
        })
        .eq('id', auth.pc.id)
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected completion error' },
      { status: 500 }
    )
  }
}
