import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { serializePc, friendlyDbError, resolvePcDoctorPlan, type PcDeviceRow, type PcCommandRow } from '../_lib/auth'

export async function GET() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
    }

    const { data: devices, error: devErr } = await supabase
      .from('pc_doctor_devices')
      .select('id, user_id, name, hostname, os_version, cpu_model, total_ram_gb, metrics, paired_at, last_seen_at')
      .eq('user_id', user.id)
      .order('last_seen_at', { ascending: false })

    if (devErr) {
      return NextResponse.json({ error: friendlyDbError(devErr.message) }, { status: 500 })
    }

    const accountPlan = resolvePcDoctorPlan(user.email, user.id)
    const deviceList = (devices || []) as PcDeviceRow[]
    if (deviceList.length === 0) {
      return NextResponse.json({ pcs: [], accountPlan })
    }

    const deviceIds = deviceList.map((d) => d.id)
    const { data: commands } = await supabase
      .from('pc_doctor_commands')
      .select('id, pc_id, user_id, type, status, message, result, created_at, updated_at, completed_at')
      .in('pc_id', deviceIds)
      .order('created_at', { ascending: false })
      .limit(100)

    const cmdList = (commands || []) as PcCommandRow[]
    const pcs = deviceList
      .map((d) => serializePc(d, cmdList))
      .sort((a, b) => Number(b.online) - Number(a.online))

    return NextResponse.json({ pcs, accountPlan })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
