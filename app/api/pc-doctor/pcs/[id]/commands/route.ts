import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { friendlyDbError } from '../../../_lib/auth'

const ALLOWED_COMMANDS = new Set(['scan', 'clean_junk', 'restart'])

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: pcId } = await context.params
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
    }

    const body = await req.json().catch(() => ({}))
    const type = String(body?.type || '').trim()
    const payload =
      body?.payload && typeof body.payload === 'object' ? body.payload : null

    if (!ALLOWED_COMMANDS.has(type)) {
      return NextResponse.json(
        { error: 'Invalid command type. Allowed: scan, clean_junk, restart.' },
        { status: 400 }
      )
    }

    // Verify ownership of this paired PC
    const { data: pc, error: pcErr } = await supabase
      .from('pc_doctor_devices')
      .select('id, name')
      .eq('id', pcId)
      .eq('user_id', user.id)
      .maybeSingle()

    if (pcErr) {
      return NextResponse.json({ error: friendlyDbError(pcErr.message) }, { status: 500 })
    }
    if (!pc) {
      return NextResponse.json({ error: 'PC not found or unauthorized.' }, { status: 404 })
    }

    // Avoid duplicate queued command of the same type (unless a custom payload is supplied)
    if (!payload) {
      const { data: existing } = await supabase
        .from('pc_doctor_commands')
        .select('id, pc_id, type, status, message, result, created_at, updated_at, completed_at')
        .eq('pc_id', pcId)
        .eq('type', type)
        .in('status', ['pending', 'running'])
        .maybeSingle()

      if (existing) {
        return NextResponse.json({
          command: {
            id: existing.id,
            pcId: existing.pc_id,
            type: existing.type,
            status: existing.status,
            message: existing.message,
            result: existing.result,
            createdAt: existing.created_at,
            updatedAt: existing.updated_at,
            completedAt: existing.completed_at,
          },
        })
      }
    }

    let queuedMessage = `Queued "${type.replace('_', ' ')}" from mobile dashboard`
    if (payload?.mode === 'locate_pc') {
      queuedMessage = 'Queued Find My PC location ping from mobile dashboard'
    } else if (payload?.mode === 'lock_and_alarm') {
      queuedMessage = 'Owner triggered Remote Theft Lock & Loud Alarm'
    } else if (payload?.mode === 'pre_exam_lab_mode') {
      queuedMessage = 'Queued Pre-Exam Lab Mode (Boost RAM + Clean Junk + Security Check)'
    } else if (payload?.mode === 'winget_update') {
      queuedMessage = 'Queued 1-Click Software Updater (winget)'
    } else if (payload?.mode === 'deep_storage') {
      queuedMessage = 'Queued Deep Storage & Duplicate File scan from dashboard'
    } else if (payload?.mode === 'approved_cleanup') {
      const catCount = Array.isArray(payload.categories) ? payload.categories.length : 0
      const fileCount = Array.isArray(payload.filePaths) ? payload.filePaths.length : 0
      queuedMessage = `Owner approved removal of ${catCount} junk categories & ${fileCount} files`
    }

    const { data: inserted, error: insertErr } = await supabase
      .from('pc_doctor_commands')
      .insert({
        pc_id: pcId,
        user_id: user.id,
        type,
        status: 'pending',
        message: queuedMessage,
        result: payload,
      })
      .select('id, pc_id, type, status, message, result, created_at, updated_at, completed_at')
      .single()

    if (insertErr) {
      return NextResponse.json({ error: friendlyDbError(insertErr.message) }, { status: 500 })
    }

    return NextResponse.json(
      {
        command: {
          id: inserted.id,
          pcId: inserted.pc_id,
          type: inserted.type,
          status: inserted.status,
          message: inserted.message,
          result: inserted.result,
          createdAt: inserted.created_at,
          updatedAt: inserted.updated_at,
          completedAt: inserted.completed_at,
        },
      },
      { status: 201 }
    )
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected error' },
      { status: 500 }
    )
  }
}
