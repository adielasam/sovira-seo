import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { buildUnsubscribeUrl } from '@/lib/mailer'
import { buildRealReport, periodDays, renderRealReportEmail } from '@/lib/reports/real-report'

export const maxDuration = 60

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) {
    return NextResponse.json({ success: false, error: 'CRON_SECRET is not configured; reports are not sent.' }, { status: 503 })
  }
  if (request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return new NextResponse('Unauthorized', { status: 401 })
  }

  const dryRun = new URL(request.url).searchParams.get('dry_run') === '1'
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  )
  const resend = new Resend(process.env.RESEND_API_KEY || 're_dummy')
  const from = process.env.REPORT_FROM_EMAIL || 'Sovira <hello@sovira.com.ng>'
  const now = new Date()

  const { data: schedules, error: scheduleError } = await supabase.from('report_schedules').select('*')
  if (scheduleError) return NextResponse.json({ success: false, error: scheduleError.message }, { status: 500 })

  let emailsSent = 0
  let skippedNoData = 0
  let skippedNotDue = 0
  let skippedOptOut = 0
  const failures: { scheduleId: string; error: string }[] = []
  const previews: any[] = []

  for (const schedule of schedules || []) {
    try {
      const days = periodDays(schedule.frequency)
      const periodStart = new Date(now.getTime() - days * 24 * 60 * 60 * 1000)

      const { data: sentLogs, error: sentError } = await supabase
        .from('activity_logs')
        .select('created_at, details')
        .eq('user_id', schedule.user_id)
        .eq('action', 'Automated Report Sent')
        .gte('created_at', periodStart.toISOString())
      if (sentError) throw sentError
      if ((sentLogs || []).some((log: any) => log.details?.schedule_id === schedule.id)) {
        skippedNotDue++
        continue
      }

      const { data: profile } = await supabase.from('user_profiles').select('*').eq('id', schedule.user_id).maybeSingle()
      if (profile?.marketing_emails_opt_out) {
        skippedOptOut++
        continue
      }

      const [activityRes, contentRes, auditsRes, keywordsRes] = await Promise.all([
        supabase.from('activity_logs').select('action, details, created_at').eq('user_id', schedule.user_id).gte('created_at', periodStart.toISOString()).order('created_at', { ascending: false }),
        supabase.from('content_generations').select('topic, content_type, word_count, status, created_at').eq('user_id', schedule.user_id).gte('created_at', periodStart.toISOString()).order('created_at', { ascending: false }),
        supabase.from('audits').select('url, scores, issues, created_at').eq('user_id', schedule.user_id).order('created_at', { ascending: false }).limit(50),
        supabase.from('tracked_keywords').select('keyword, rank_history').eq('user_id', schedule.user_id),
      ])
      for (const result of [activityRes, contentRes, auditsRes, keywordsRes]) {
        if (result.error) throw result.error
      }

      const report = buildRealReport({
        frequency: schedule.frequency || 'Weekly',
        periodStart,
        periodEnd: now,
        site: profile?.base_website || profile?.website || null,
        activity: activityRes.data || [],
        content: contentRes.data || [],
        audits: auditsRes.data || [],
        keywords: keywordsRes.data || [],
      })

      if (!report.hasMeaningfulData) {
        skippedNoData++
        continue
      }
      if (dryRun) {
        previews.push({ scheduleId: schedule.id, frequency: schedule.frequency, site: report.site, usage: report.usage, contentCreated: report.content.created, audit: report.audit, keywords: report.keywords })
        continue
      }

      const recipients = String(schedule.emails || '').split(',').map((email) => email.trim()).filter(Boolean)
      if (!recipients.length) continue
      const unsubscribeUrl = buildUnsubscribeUrl(schedule.user_id, recipients[0])
      const { error: sendError } = await resend.emails.send({
        from,
        to: recipients,
        subject: `Your Sovira ${schedule.frequency || 'Weekly'} report${report.site ? `: ${report.site}` : ''}`,
        html: renderRealReportEmail(report, unsubscribeUrl),
        headers: {
          'List-Unsubscribe': `<${unsubscribeUrl}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
      })
      if (sendError) throw new Error(sendError.message || 'Resend rejected the report email')

      const { error: logError } = await supabase.from('activity_logs').insert([{
        user_id: schedule.user_id,
        action: 'Automated Report Sent',
        details: { schedule_id: schedule.id, frequency: schedule.frequency, period_start: report.periodStart, period_end: report.periodEnd, recipients: recipients.length },
      }])
      if (logError) throw logError
      emailsSent++
    } catch (error: any) {
      failures.push({ scheduleId: schedule.id, error: error?.message || 'Unknown report error' })
    }
  }

  return NextResponse.json({
    success: failures.length === 0,
    dryRun,
    emailsSent,
    skippedNoData,
    skippedNotDue,
    skippedOptOut,
    failures,
    ...(dryRun ? { previews } : {}),
  })
}
