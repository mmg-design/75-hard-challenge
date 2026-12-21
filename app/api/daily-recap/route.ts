import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { OUTREACH_GOAL, OUTREACH_TYPES, isLogComplete, hasLoggedActivity } from '@/lib/utils'
import type { DailyLog, Profile, Streak } from '@/types'

const DEFAULT_TIMEZONE = 'America/Denver'
const CHALLENGE_DAYS = 75

function authorizeCron(request: Request): { ok: true } | { ok: false; response: NextResponse } {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) return { ok: true }

  const authHeader = request.headers.get('authorization')
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null
  const querySecret = new URL(request.url).searchParams.get('secret')

  if (bearer === cronSecret || querySecret === cronSecret) return { ok: true }

  return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
}

function dateInTz(tz: string, offsetDays = 0): string {
  const base = new Date(Date.now() + offsetDays * 86_400_000)
  return base.toLocaleDateString('en-CA', { timeZone: tz })
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86_400_000)
}

function lifeMissed(log: DailyLog): string[] {
  const missed: string[] = []
  if (!log.diet_complete) missed.push('diet')
  if (!log.outdoor_workout_complete) missed.push('workout')
  if (log.water_oz < 64) missed.push('water')
  if (log.pages_read < 10) missed.push('reading')
  if (!log.progress_picture_url?.trim()) missed.push('photo')
  return missed
}

function outreachBreakdown(log: DailyLog): string {
  const parts = OUTREACH_TYPES
    .filter(t => (log.outreach_details?.[t.key] ?? 0) > 0)
    .map(t => `${log.outreach_details[t.key]} ${t.label.toLowerCase()}`)
  return parts.length ? ` (${parts.join(', ')})` : ''
}

export async function GET(request: Request) {
  const auth = authorizeCron(request)
  if (!auth.ok) return auth.response

  const webhookUrl = process.env.SLACK_WEBHOOK_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

  if (!webhookUrl) {
    return NextResponse.json({ error: 'SLACK_WEBHOOK_URL not configured' }, { status: 500 })
  }

  const { searchParams } = new URL(request.url)

  // Connectivity test: posts exactly the text given, nothing from the database.
  const customMsg = searchParams.get('msg')
  if (customMsg) {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: customMsg }),
    })
    const body = await res.text()
    return NextResponse.json({ ok: res.ok, slackStatus: res.status, slackBody: body })
  }

  if (!serviceKey || !supabaseUrl) {
    return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL not configured' }, { status: 500 })
  }

  const supabase = createClient(supabaseUrl, serviceKey)

  const [
    { data: profiles, error: profilesError },
    { data: settingsRows, error: settingsError },
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('is_active', true).order('first_name'),
    supabase.from('challenge_settings').select('*').order('created_at', { ascending: false }).limit(1),
  ])

  if (profilesError || settingsError) {
    return NextResponse.json({
      error: 'Database query failed',
      profilesError: profilesError?.message,
      settingsError: settingsError?.message,
    }, { status: 500 })
  }

  const startDate: string = settingsRows?.[0]?.start_date ?? '2026-12-28'
  const endDate: string = settingsRows?.[0]?.end_date ?? '2027-03-12'

  // The recap covers "yesterday" in the default timezone, so it reflects a finished day.
  // ?date=YYYY-MM-DD overrides it (useful for testing).
  const dateOverride = searchParams.get('date')
  const recapDate = dateOverride && /^\d{4}-\d{2}-\d{2}$/.test(dateOverride) ? dateOverride : dateInTz(DEFAULT_TIMEZONE, -1)

  if (recapDate < startDate) {
    return NextResponse.json({ ok: true, skipped: true, reason: `Challenge starts ${startDate}` })
  }
  if (recapDate > endDate) {
    return NextResponse.json({ ok: true, skipped: true, reason: 'Challenge has ended' })
  }

  const dayNumber = Math.min(CHALLENGE_DAYS, daysBetween(startDate, recapDate) + 1)
  const daysLeft = Math.max(0, CHALLENGE_DAYS - dayNumber)

  const [
    { data: logs, error: logsError },
    { data: streaks, error: streaksError },
  ] = await Promise.all([
    supabase.from('daily_logs').select('*').eq('log_date', recapDate),
    supabase.from('streaks').select('*'),
  ])

  if (logsError || streaksError) {
    return NextResponse.json({
      error: 'Database query failed',
      logsError: logsError?.message,
      streaksError: streaksError?.message,
    }, { status: 500 })
  }

  const logFor = (userId: string, type: 'life' | 'business') =>
    (logs ?? []).find((l: DailyLog) => l.user_id === userId && l.challenge_type === type)
  const streakFor = (userId: string, type: 'life' | 'business') =>
    (streaks ?? []).find((s: Streak) => s.user_id === userId && s.challenge_type === type)?.current_streak ?? 0

  let completeCount = 0
  let totalTracks = 0

  const memberBlocks = (profiles ?? []).map((p: Profile) => {
    const name = `${p.first_name} ${p.last_name}`
    const life = logFor(p.id, 'life')
    const biz = logFor(p.id, 'business')

    totalTracks += 2

    let lifeLine: string
    if (!life || !hasLoggedActivity(life)) {
      lifeLine = '• Life: not logged'
    } else if (isLogComplete(life, 'life')) {
      completeCount++
      lifeLine = `• Life: complete, ${streakFor(p.id, 'life')}-day streak`
    } else {
      lifeLine = `• Life: ${5 - lifeMissed(life).length}/5 (missed ${lifeMissed(life).join(', ')})`
    }

    let bizLine: string
    if (!biz || biz.outreach_count <= 0) {
      bizLine = '• Business: not logged'
    } else if (isLogComplete(biz, 'business')) {
      completeCount++
      bizLine = `• Business: ${biz.outreach_count}/${OUTREACH_GOAL}${outreachBreakdown(biz)}, ${streakFor(p.id, 'business')}-day streak`
    } else {
      bizLine = `• Business: ${biz.outreach_count}/${OUTREACH_GOAL}${outreachBreakdown(biz)}`
    }

    return `*${name}*\n${lifeLine}\n${bizLine}`
  })

  const everyone = completeCount === totalTracks && totalTracks > 0
  const footer = everyone
    ? `Everyone finished both tracks. Day ${dayNumber} of ${CHALLENGE_DAYS}, ${daysLeft} days remaining.`
    : `${completeCount} of ${totalTracks} tracks complete. Day ${dayNumber} of ${CHALLENGE_DAYS}, ${daysLeft} day${daysLeft !== 1 ? 's' : ''} remaining.`

  const message = [
    `*75 Hard: Day ${dayNumber} recap* (${recapDate})`,
    '',
    memberBlocks.join('\n\n'),
    '',
    `_${footer}_`,
  ].join('\n')

  const slackRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: message }),
  })
  const slackBody = await slackRes.text()

  if (!slackRes.ok) {
    return NextResponse.json({ error: 'Slack delivery failed', slackStatus: slackRes.status, slackBody }, { status: 502 })
  }

  return NextResponse.json({
    ok: true,
    day: dayNumber,
    recapDate,
    timezone: DEFAULT_TIMEZONE,
    members: (profiles ?? []).length,
    message,
  })
}
