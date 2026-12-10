import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { authenticateAgent, friendlyDbError, resolvePcDoctorPlan } from '../../_lib/auth'

export async function POST(req: Request) {
  try {
    const auth = await authenticateAgent(req)
    if (auth.error || !auth.pc) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const body = await req.json().catch(() => ({}))
    const metrics = body?.metrics && typeof body.metrics === 'object' ? body.metrics : null
    const nowIso = new Date().toISOString()

    const admin = createAdminClient()
    const updateFields: Record<string, unknown> = { last_seen_at: nowIso }
    if (body?.hostname) updateFields.hostname = String(body.hostname).slice(0, 80)
    if (body?.osVersion) updateFields.os_version = String(body.osVersion).slice(0, 120)
    if (metrics) {
      const sanitizedMetrics: Record<string, unknown> = { ...metrics, reportedAt: nowIso }
      if (metrics.offlineSync && typeof metrics.offlineSync === 'object') {
        const osync = metrics.offlineSync as Record<string, unknown>
        sanitizedMetrics.offlineSync = {
          totalFreedMb: Number(osync.totalFreedMb || 0),
          spaceAppsCount: Number(osync.spaceAppsCount || 0),
          recentScans: Array.isArray(osync.recentScans) ? osync.recentScans.slice(0, 20) : [],
          recentCleanLogs: Array.isArray(osync.recentCleanLogs) ? osync.recentCleanLogs.slice(0, 20) : [],
        }
      }
      updateFields.metrics = sanitizedMetrics
    }

    const { error: updErr } = await admin
      .from('pc_doctor_devices')
      .update(updateFields)
      .eq('id', auth.pc.id)

    if (updErr) {
      return NextResponse.json({ error: friendlyDbError(updErr.message) }, { status: 500 })
    }

    // Claim any pending remote commands for this PC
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

    return NextResponse.json({
      ok: true,
      pcName: auth.pc.name,
      accountPlan: resolvePcDoctorPlan(null, auth.pc.user_id),
      commands: pending || [],
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected heartbeat error' },
      { status: 500 }
    )
  }
}
