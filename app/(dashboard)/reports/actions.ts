'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { checkUsageLimit } from '@/lib/usage'
import { buildRealReport, periodDays } from '@/lib/reports/real-report'

export async function generateReportAction(type: string, name: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  if (!user) return { error: 'Not authenticated' }

  const { limitReached } = await checkUsageLimit(user.id, 'audit') // Using audit usage limit for reports
  if (limitReached) {
    return { error: 'LIMIT_REACHED', message: 'You have reached your Free plan report generation limit.' }
  }

  try {
    const days = periodDays(type)
    const periodEnd = new Date()
    const periodStart = new Date(periodEnd.getTime() - days * 24 * 60 * 60 * 1000)
    const [profileRes, activityRes, contentRes, auditsRes, keywordsRes] = await Promise.all([
      supabase.from('user_profiles').select('*').eq('id', user.id).maybeSingle(),
      supabase.from('activity_logs').select('action, details, created_at').eq('user_id', user.id).gte('created_at', periodStart.toISOString()),
      supabase.from('content_generations').select('topic, content_type, word_count, status, created_at').eq('user_id', user.id).gte('created_at', periodStart.toISOString()),
      supabase.from('audits').select('url, scores, issues, created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50),
      supabase.from('tracked_keywords').select('keyword, rank_history').eq('user_id', user.id),
    ])
    for (const result of [activityRes, contentRes, auditsRes, keywordsRes]) {
      if (result.error) throw result.error
    }
    const reportData = buildRealReport({
      frequency: type,
      periodStart,
      periodEnd,
      site: profileRes.data?.base_website || profileRes.data?.website || null,
      activity: activityRes.data || [],
      content: contentRes.data || [],
      audits: auditsRes.data || [],
      keywords: keywordsRes.data || [],
    })
    const sizeEstimate = `${Math.max(1, Math.round(JSON.stringify(reportData).length / 1024))} KB`

    const { data, error } = await supabase.from('reports').insert([{
      user_id: user.id,
      name,
      type,
      size: sizeEstimate,
      content: reportData
    }]).select('id').single()

    if (error) throw error

    await supabase.from('activity_logs').insert([{
      user_id: user.id,
      action: 'Report Generated',
      details: { type, name, reportId: data.id }
    }])

    revalidatePath('/reports')
    return { success: true, id: data.id }
  } catch (error: any) {
    console.error('Report Generation Error:', error)
    return { error: error.message || 'Failed to generate report.' }
  }
}

export async function getReportsAction() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  if (!user) return { error: 'Not authenticated' }

  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) return { error: error.message }
  return { data }
}

export async function getReportByIdAction(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  if (!user) return { error: 'Not authenticated' }

  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (error) return { error: error.message }
  return { data }
}

export async function saveReportScheduleAction(scheduleData: { frequency: string, emails: string, type: string }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  if (!user) return { error: 'Not authenticated' }

  const { error } = await supabase
    .from('report_schedules')
    .upsert({
      user_id: user.id,
      frequency: scheduleData.frequency,
      emails: scheduleData.emails,
      type: scheduleData.type,
      updated_at: new Date().toISOString()
    }, { onConflict: 'user_id, frequency' })

  if (error) {
    console.error('Schedule Error:', error)
    return { error: error.message }
  }

  revalidatePath('/reports')
  return { success: true }
}

export async function getReportSchedulesAction() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  if (!user) return { error: 'Not authenticated' }

  const { data, error } = await supabase
    .from('report_schedules')
    .select('*')
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  return { data }
}
