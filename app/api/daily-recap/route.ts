import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { getDayNumber } from '@/lib/utils'
import type { DailyLog, Profile, Streak } from '@/types'

const METRIC_LABELS = [
  'Diet',
  'Outdoor workout',
  'Indoor workout',
  'Water (64 oz)',
  'Reading (10 pg)',
]

const METRIC_CHECKS: ((l: DailyLog) => boolean)[] = [
  l => l.diet_complete,
  l => l.outdoor_workout_complete,
  l => l.indoor_workout_complete,
  l => l.water_oz >= 64,
  l => l.pages_read >= 10,
]

function countMetrics(log: DailyLog): number {
  return METRIC_CHECKS.filter(check => check(log)).length
}

export async function GET(request: Request) {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!webhookUrl) {
    return NextResponse.json({ error: 'SLACK_WEBHOOK_URL not configured' }, { status: 500 })
  }

  // Allow a one-off custom message via ?msg=... (no DB needed)
  const { searchParams } = new URL(request.url)
  const customMsg = searchParams.get('msg')
  if (customMsg) {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: customMsg }),
    })
    return NextResponse.json({ ok: res.ok })
  }

  if (!serviceKey) {
    return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY not configured' }, { status: 500 })
  }

  // Service role client bypasses RLS — safe for server-only cron use
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey)

  // Use Mountain Time for the "today" date
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Denver' })

  const [
    { data: profiles },
    { data: todayLogs },
    { data: streaks },
    { data: settingsRows },
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('is_active', true).order('first_name'),
    supabase.from('daily_logs').select('*').eq('log_date', today),
    supabase.from('streaks').select('*'),
    supabase.from('challenge_settings').select('*').order('created_at', { ascending: false }).limit(1),
  ])

  const startDate: string = settingsRows?.[0]?.start_date ?? '2026-05-16'
  const dayNumber = getDayNumber(startDate)

  // Don't send until the challenge has actually started
  if (dayNumber <= 0) {
    return NextResponse.json({ ok: true, skipped: true, reason: 'Challenge has not started yet' })
  }

  const daysLeft = Math.max(0, 75 - dayNumber)

  const logMap = new Map((todayLogs ?? []).map((l: DailyLog) => [l.user_id, l]))
  const streakMap = new Map((streaks ?? []).map((s: Streak) => [s.user_id, s]))

  const memberLines = (profiles ?? []).map((p: Profile) => {
    const log = logMap.get(p.id)
    const currentStreak = streakMap.get(p.id)?.current_streak ?? 0

    if (!log) {
      return `❌ *${p.first_name} ${p.last_name}* — Not logged yet`
    }

    const n = countMetrics(log)
    if (n === 5) {
      return `✅ *${p.first_name} ${p.last_name}* — All 5 complete  🔥 ${currentStreak}-day streak`
    }

    const missed = METRIC_CHECKS
      .map((check, i) => (check(log) ? null : METRIC_LABELS[i]))
      .filter(Boolean)
    return `⚠️ *${p.first_name} ${p.last_name}* — ${n}/5  _(missed: ${missed.join(', ')})_`
  })

  const allComplete = memberLines.every(l => l.startsWith('✅'))
  const footer = allComplete
    ? `🏆 Everyone crushed it today! Day ${dayNumber} of 75 · ${daysLeft} days remaining.`
    : `Day ${dayNumber} of 75 · ${daysLeft} day${daysLeft !== 1 ? 's' : ''} remaining.`

  const message = [
    `📊 *75 Hard — Day ${dayNumber} Recap*`,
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

  if (!slackRes.ok) {
    return NextResponse.json({ error: 'Slack delivery failed', slackStatus: slackRes.status }, { status: 502 })
  }

  return NextResponse.json({
    ok: true,
    day: dayNumber,
    today,
    members: (profiles ?? []).length,
    message,
  })
}
