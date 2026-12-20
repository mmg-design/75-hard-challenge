import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { getDayNumber } from '@/lib/utils'
import type { DailyLog, Profile, Streak } from '@/types'

const RECAP_TIMEZONE = 'America/Denver'

const METRIC_LABELS = [
  'Diet',
  'Outdoor workout',
  'Indoor workout',
  'Water (64 oz)',
  'Reading (10 pg)',
  'Progress photo',
]

function isDayComplete(log: DailyLog): boolean {
  return (
    log.diet_complete &&
    log.outdoor_workout_complete &&
    log.indoor_workout_complete &&
    log.water_oz >= 64 &&
    log.pages_read >= 10 &&
    !!log.progress_picture_url?.trim()
  )
}

function countMetrics(log: DailyLog): number {
  let n = 0
  if (log.diet_complete) n++
  if (log.outdoor_workout_complete) n++
  if (log.indoor_workout_complete) n++
  if (log.water_oz >= 64) n++
  if (log.pages_read >= 10) n++
  if (log.progress_picture_url?.trim()) n++
  return n
}

function hasAnyActivity(log: DailyLog): boolean {
  return countMetrics(log) > 0
}

function authorizeCron(request: Request): { ok: true } | { ok: false; response: NextResponse } {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) return { ok: true }

  const authHeader = request.headers.get('authorization')
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null
  const querySecret = new URL(request.url).searchParams.get('secret')

  if (bearer === cronSecret || querySecret === cronSecret) return { ok: true }

  return {
    ok: false,
    response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
  }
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
    return NextResponse.json({
      error: 'SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL not configured',
    }, { status: 500 })
  }

  const supabase = createClient(supabaseUrl, serviceKey)

  const today = new Date().toLocaleDateString('en-CA', { timeZone: RECAP_TIMEZONE })

  const [
    { data: profiles, error: profilesError },
    { data: todayLogs, error: logsError },
    { data: streaks, error: streaksError },
    { data: settingsRows, error: settingsError },
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('is_active', true).order('first_name'),
    supabase.from('daily_logs').select('*').eq('log_date', today),
    supabase.from('streaks').select('*'),
    supabase.from('challenge_settings').select('*').order('created_at', { ascending: false }).limit(1),
  ])

  if (profilesError || logsError || streaksError || settingsError) {
    return NextResponse.json({
      error: 'Database query failed',
      profilesError: profilesError?.message,
      logsError: logsError?.message,
      streaksError: streaksError?.message,
      settingsError: settingsError?.message,
    }, { status: 500 })
  }

  const startDate: string = settingsRows?.[0]?.start_date ?? '2026-12-22'
  const dayNumber = getDayNumber(startDate)

  if (dayNumber <= 0) {
    return NextResponse.json({ ok: true, skipped: true, reason: 'Challenge has not started yet' })
  }

  const daysLeft = Math.max(0, 75 - dayNumber)

  const logMap = new Map((todayLogs ?? []).map((l: DailyLog) => [l.user_id, l]))
  const streakMap = new Map((streaks ?? []).map((s: Streak) => [s.user_id, s]))

  const memberLines = (profiles ?? []).map((p: Profile) => {
    const log = logMap.get(p.id)
    const currentStreak = streakMap.get(p.id)?.current_streak ?? 0

    if (!log || !hasAnyActivity(log)) {
      return `❌ *${p.first_name} ${p.last_name}* — Not logged yet`
    }

    if (isDayComplete(log)) {
      return `✅ *${p.first_name} ${p.last_name}* — All requirements complete  🔥 ${currentStreak}-day streak`
    }

    const missed: string[] = []
    if (!log.diet_complete) missed.push(METRIC_LABELS[0])
    if (!log.outdoor_workout_complete) missed.push(METRIC_LABELS[1])
    if (!log.indoor_workout_complete) missed.push(METRIC_LABELS[2])
    if (log.water_oz < 64) missed.push(METRIC_LABELS[3])
    if (log.pages_read < 10) missed.push(METRIC_LABELS[4])
    if (!log.progress_picture_url?.trim()) missed.push(METRIC_LABELS[5])

    const n = countMetrics(log)
    return `⚠️ *${p.first_name} ${p.last_name}* — ${n}/6  _(missed: ${missed.join(', ')})_`
  })

  const allComplete = memberLines.every(l => l.startsWith('✅'))
  const footer = allComplete
    ? `🏆 Everyone crushed it today! Day ${dayNumber} of 75 · ${daysLeft} days remaining.`
    : `Day ${dayNumber} of 75 · ${daysLeft} day${daysLeft !== 1 ? 's' : ''} remaining.`

  const message = [
    `📊 *75 Hard — Day ${dayNumber} Recap* (${today})`,
    '',
    ...memberLines,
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
    return NextResponse.json({
      error: 'Slack delivery failed',
      slackStatus: slackRes.status,
      slackBody,
    }, { status: 502 })
  }

  return NextResponse.json({
    ok: true,
    day: dayNumber,
    today,
    timezone: RECAP_TIMEZONE,
    members: (profiles ?? []).length,
    message,
  })
}
