export type ActivityRow = { action: string; details?: Record<string, any> | null; created_at: string }
export type ContentRow = { topic?: string | null; content_type?: string | null; word_count?: number | null; status?: string | null; created_at: string }
export type AuditRow = { url: string; scores?: Record<string, any> | null; issues?: any; created_at: string }
export type KeywordRow = { keyword: string; rank_history?: { date: string; rank: number }[] | null }

const IGNORED_ACTIONS = new Set(['Automated Report Sent', 'Report Scheduled', 'LOGIN', 'Password Updated'])

export function periodDays(frequency?: string | null) {
  return String(frequency || '').toLowerCase() === 'monthly' ? 30 : 7
}

export function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

function issueCount(issues: any) {
  if (Array.isArray(issues)) return issues.length
  if (issues && typeof issues === 'object') {
    return Object.values(issues).reduce((sum: number, value: any) => sum + (Array.isArray(value) ? value.length : 0), 0)
  }
  return 0
}

export function buildRealReport(input: {
  frequency: string
  periodStart: Date
  periodEnd: Date
  site?: string | null
  activity: ActivityRow[]
  content: ContentRow[]
  audits: AuditRow[]
  keywords: KeywordRow[]
}) {
  const start = input.periodStart.getTime()
  const activity = input.activity.filter((row) => !IGNORED_ACTIONS.has(row.action))
  const usageByAction: Record<string, number> = {}
  let words = 0
  for (const row of activity) {
    usageByAction[row.action] = (usageByAction[row.action] || 0) + 1
    const detailWords = Number(row.details?.words || row.details?.word_count || 0)
    if (Number.isFinite(detailWords)) words += detailWords
  }
  const contentWords = input.content.reduce((sum, row) => sum + (Number(row.word_count) || 0), 0)
  if (!words) words = contentWords

  const auditsInPeriod = input.audits.filter((row) => new Date(row.created_at).getTime() >= start)
  const latestAudit = [...auditsInPeriod].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))[0] || null
  const previousAudit = latestAudit
    ? input.audits.filter((row) => row.url === latestAudit.url && +new Date(row.created_at) < +new Date(latestAudit.created_at))
        .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))[0] || null
    : null
  const auditScore = latestAudit ? Number(latestAudit.scores?.overall) : NaN
  const previousScore = previousAudit ? Number(previousAudit.scores?.overall) : NaN

  const movements = input.keywords.flatMap((row) => {
    const history = [...(row.rank_history || [])]
      .filter((point) => point && Number.isFinite(Number(point.rank)) && !Number.isNaN(+new Date(point.date)))
      .sort((a, b) => +new Date(a.date) - +new Date(b.date))
    if (!history.length) return []
    const latest = history[history.length - 1]
    const beforePeriod = [...history].reverse().find((point) => +new Date(point.date) < start)
    const firstInPeriod = history.find((point) => +new Date(point.date) >= start)
    const baseline = beforePeriod || (firstInPeriod && firstInPeriod !== latest ? firstInPeriod : null)
    return [{
      keyword: row.keyword,
      currentRank: Number(latest.rank),
      previousRank: baseline ? Number(baseline.rank) : null,
      change: baseline ? Number(baseline.rank) - Number(latest.rank) : null,
      checkedInPeriod: +new Date(latest.date) >= start,
    }]
  })
  const changed = movements.filter((row) => row.checkedInPeriod && row.change !== null && row.change !== 0)
  const gains = changed.filter((row) => (row.change || 0) > 0).sort((a, b) => (b.change || 0) - (a.change || 0)).slice(0, 5)
  const losses = changed.filter((row) => (row.change || 0) < 0).sort((a, b) => (a.change || 0) - (b.change || 0)).slice(0, 5)
  const top10 = movements.filter((row) => row.currentRank > 0 && row.currentRank <= 10).length

  const hasMeaningfulData = activity.length > 0 || input.content.length > 0 || auditsInPeriod.length > 0 || changed.length > 0
  const nextAction = losses.length
    ? `Review “${losses[0].keyword}” first — it moved from #${losses[0].previousRank} to #${losses[0].currentRank}.`
    : latestAudit && issueCount(latestAudit.issues) > 0
      ? `Fix the highest-impact issue from your latest audit of ${latestAudit.url}, then run the audit again to measure the change.`
      : input.content.length
        ? 'Publish or promote your newest Sovira content, then track its target keyword so the next report can measure movement.'
        : 'Run a site audit or track a keyword so your next report has a measured baseline.'

  return {
    frequency: input.frequency,
    periodStart: input.periodStart.toISOString(),
    periodEnd: input.periodEnd.toISOString(),
    site: input.site || latestAudit?.url || null,
    hasMeaningfulData,
    usage: { totalActions: activity.length, words, byAction: usageByAction },
    content: {
      created: input.content.length,
      words: contentWords,
      items: input.content.slice(0, 5).map((row) => ({ topic: row.topic || 'Untitled content', type: row.content_type || 'Content', words: Number(row.word_count) || 0 })),
    },
    audit: latestAudit ? {
      url: latestAudit.url,
      score: Number.isFinite(auditScore) ? auditScore : null,
      previousScore: Number.isFinite(previousScore) ? previousScore : null,
      change: Number.isFinite(auditScore) && Number.isFinite(previousScore) ? auditScore - previousScore : null,
      issues: issueCount(latestAudit.issues),
      auditsRun: auditsInPeriod.length,
    } : null,
    keywords: { tracked: input.keywords.length, top10, gains, losses },
    nextAction,
  }
}

export type RealReport = ReturnType<typeof buildRealReport>

export function renderRealReportEmail(report: RealReport, unsubscribeUrl: string) {
  const date = (value: string) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  const usageRows = Object.entries(report.usage.byAction).sort((a, b) => b[1] - a[1]).slice(0, 8)
    .map(([action, count]) => `<li>${escapeHtml(action)}: <strong>${count}</strong></li>`).join('')
  const contentRows = report.content.items.map((item) => `<li>${escapeHtml(item.topic)} <span style="color:#64748b">(${escapeHtml(item.type)}${item.words ? `, ${item.words.toLocaleString()} words` : ''})</span></li>`).join('')
  const movementRows = [...report.keywords.gains, ...report.keywords.losses]
    .map((row) => `<li>${escapeHtml(row.keyword)}: #${row.previousRank} → #${row.currentRank} (${(row.change || 0) > 0 ? '+' : ''}${row.change})</li>`).join('')
  const audit = report.audit
    ? `<p><strong>${escapeHtml(report.audit.url)}</strong><br>Latest score: <strong>${report.audit.score ?? 'Not recorded'}${report.audit.score !== null ? '/100' : ''}</strong>${report.audit.change !== null ? ` (${report.audit.change >= 0 ? '+' : ''}${report.audit.change} vs previous audit)` : ' (first measured audit in this comparison)'}<br>Issues recorded: ${report.audit.issues} · Audits run this period: ${report.audit.auditsRun}</p>`
    : '<p>No site audit was run in this period.</p>'

  return `<!doctype html><html><body style="margin:0;background:#f8fafc;font-family:Arial,sans-serif;color:#0f172a">
  <div style="max-width:640px;margin:0 auto;padding:32px 20px">
    <h1 style="margin:0">Sovira ${escapeHtml(report.frequency)} report</h1>
    <p style="color:#64748b">${report.site ? `${escapeHtml(report.site)} · ` : ''}${date(report.periodStart)} – ${date(report.periodEnd)}</p>
    <div style="background:#fff;border-radius:12px;padding:24px;margin-top:20px">
      <h2>Your usage</h2>
      <p><strong>${report.usage.totalActions}</strong> recorded actions · <strong>${report.content.created}</strong> content pieces created · <strong>${report.usage.words.toLocaleString()}</strong> words generated</p>
      ${usageRows ? `<ul>${usageRows}</ul>` : '<p>No tool usage was recorded.</p>'}
      <h2>Content created</h2>
      ${contentRows ? `<ul>${contentRows}</ul>` : '<p>No new content was created in this period.</p>'}
      <h2>Site audit impact</h2>${audit}
      <h2>Keyword impact</h2>
      <p><strong>${report.keywords.tracked}</strong> keywords tracked · <strong>${report.keywords.top10}</strong> currently in the top 10</p>
      ${movementRows ? `<ul>${movementRows}</ul>` : '<p>No measured keyword movement in this period.</p>'}
      <h2>Next action</h2><p>${escapeHtml(report.nextAction)}</p>
      <p style="margin-top:28px"><a href="https://www.sovira.com.ng/dashboard" style="background:#2563eb;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Open Sovira dashboard</a></p>
    </div>
    <p style="color:#94a3b8;font-size:12px;text-align:center">Built only from activity, content, audits and rank checks recorded in your Sovira account. Traffic impact requires a connected Search Console/GA4 source.<br><a href="${escapeHtml(unsubscribeUrl)}">Unsubscribe from automated reports</a></p>
  </div></body></html>`
}
