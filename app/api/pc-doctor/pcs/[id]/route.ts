import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { serializePc, friendlyDbError, type PcDeviceRow, type PcCommandRow } from '../../_lib/auth'

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
    }

    const { data: device, error } = await supabase
      .from('pc_doctor_devices')
      .select('id, user_id, name, hostname, os_version, cpu_model, total_ram_gb, metrics, paired_at, last_seen_at')
      .eq('id', id)
      .eq('user_id', user.id)
      .maybeSingle()

    if (error) {
      return NextResponse.json({ error: friendlyDbError(error.message) }, { status: 500 })
    }
    if (!device) {
      return NextResponse.json({ error: 'PC not found.' }, { status: 404 })
    }

    const { data: commands } = await supabase
      .from('pc_doctor_commands')
      .select('id, pc_id, user_id, type, status, message, result, created_at, updated_at, completed_at')
      .eq('pc_id', id)
      .order('created_at', { ascending: false })
      .limit(20)

    return NextResponse.json({
      pc: serializePc(device as PcDeviceRow, (commands || []) as PcCommandRow[]),
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected error' },
      { status: 500 }
    )
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
    }

    const body = await req.json().catch(() => ({}))
    const name = String(body?.name || '').trim().slice(0, 60)
    if (!name) {
      return NextResponse.json({ error: 'PC name cannot be empty.' }, { status: 400 })
    }

    const { data: updated, error } = await supabase
      .from('pc_doctor_devices')
      .update({ name })
      .eq('id', id)
      .eq('user_id', user.id)
      .select('id, user_id, name, hostname, os_version, cpu_model, total_ram_gb, metrics, paired_at, last_seen_at')
      .maybeSingle()

    if (error) {
      return NextResponse.json({ error: friendlyDbError(error.message) }, { status: 500 })
    }
    if (!updated) {
      return NextResponse.json({ error: 'PC not found.' }, { status: 404 })
    }

    return NextResponse.json({ pc: serializePc(updated as PcDeviceRow, []) })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected error' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
    }

    const { error } = await supabase
      .from('pc_doctor_devices')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)

    if (error) {
      return NextResponse.json({ error: friendlyDbError(error.message) }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected error' },
      { status: 500 }
    )
  }
}
