import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import {
  type TrackingMilestoneId,
  isTrackingMilestoneReached,
  milestoneSlackLine,
  TRACKING_MILESTONES,
} from '@/lib/milestones'
import type { DailyLog, Profile } from '@/types'

export async function POST(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const webhookUrl = process.env.SLACK_WEBHOOK_URL

  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json({ error: 'Server not configured' }, { status: 500 })
  }

  const authClient = await createServerSupabaseClient()
  const { data: { user } } = await authClient.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: { log_date?: string; milestones?: TrackingMilestoneId[]; challenge_type?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const logDate = body.log_date
  const challengeType = body.challenge_type === 'business' ? 'business' : 'life'
  const milestones = (body.milestones ?? []).filter((m): m is TrackingMilestoneId =>
    TRACKING_MILESTONES.includes(m as TrackingMilestoneId)
  )

  if (!logDate || milestones.length === 0) {
    return NextResponse.json({ ok: true, skipped: true })
  }

  const admin = createClient(supabaseUrl, serviceKey)

  const [{ data: log }, { data: profile }] = await Promise.all([
    admin
      .from('daily_logs')
      .select('*')
      .eq('user_id', user.id)
      .eq('log_date', logDate)
      .eq('challenge_type', challengeType)
      .maybeSingle(),
    admin.from('profiles').select('*').eq('id', user.id).single(),
  ])

  if (!log || !profile) {
    return NextResponse.json({ error: 'Log or profile not found' }, { status: 404 })
  }

  const verified = milestones.filter(m => isTrackingMilestoneReached(log as DailyLog, m))
  if (verified.length === 0) {
    return NextResponse.json({ ok: true, skipped: true, reason: 'No milestones verified' })
  }

  const toNotify: TrackingMilestoneId[] = []
  for (const m of verified) {
    const { error } = await admin.from('milestone_events').insert({
      user_id: user.id,
      log_date: logDate,
      milestone: m,
    })
    if (!error) toNotify.push(m)
    // unique violation = already notified today
  }

  if (toNotify.length === 0 || !webhookUrl) {
    return NextResponse.json({ ok: true, notified: toNotify, slack: !!webhookUrl })
  }

  const p = profile as Profile
  const lines = toNotify.map(m =>
    milestoneSlackLine(p.first_name, p.last_name, m, log as DailyLog)
  )
  const slackText = ['⚡ *75 Hard — Live update*', '', ...lines].join('\n')

  const slackRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: slackText }),
  })

  return NextResponse.json({
    ok: true,
    notified: toNotify,
    slack: slackRes.ok,
  })
}
