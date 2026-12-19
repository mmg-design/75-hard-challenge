import type { DailyLog, ChallengeType } from '@/types'

export const CHALLENGE_START = '2027-06-01'
export const CHALLENGE_END = '2027-08-14'
export const TOTAL_DAYS = 75
export const WATER_GOAL_OZ = 64
export const WATER_MAX_OZ = 128
export const READING_GOAL_PAGES = 10
export const READING_LESSON_MAX_CHARS = 500
export const OUTREACH_GOAL = 100

export const OUTREACH_TYPES = [
  { key: 'email',      label: 'Email',       points: 1  },
  { key: 'cold_call',  label: 'Cold Call',   points: 1  },
  { key: 'video_dm',   label: 'Video DM',    points: 1  },
  { key: 'meeting',    label: 'Meeting',     points: 10 },
  { key: 'li_connect', label: 'LI Connect',  points: 1  },
  { key: 'text_dm',    label: 'Text/DM',     points: 1  },
  { key: 'referral',   label: 'Referral',    points: 1  },
] as const

export type OutreachTypeKey = typeof OUTREACH_TYPES[number]['key']

export function calcOutreachCount(details: Partial<Record<string, number>>): number {
  return OUTREACH_TYPES.reduce((sum, t) => sum + (details[t.key] ?? 0) * t.points, 0)
}

export function getTodayDate(timezone = 'America/Denver'): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: timezone })
}

export function getYesterdayDate(timezone = 'America/Denver'): string {
  const today = getTodayDate(timezone)
  const d = new Date(today + 'T12:00:00')
  d.setDate(d.getDate() - 1)
  return d.toLocaleDateString('en-CA')
}

export function hasReadingLesson(log: DailyLog | null): boolean {
  return !!log?.reading_lesson?.trim()
}

/** Count of tracked requirements for a complete day. */
export function countAllRequirements(log: DailyLog | null, challengeType: ChallengeType = 'life'): number {
  if (challengeType === 'business') return 1
  return countMetrics(log) + (hasProgressPicture(log) ? 1 : 0)
}

export const TOTAL_REQUIREMENTS = 5 // life: diet + outdoor + water + reading + picture

export const TOTAL_BUSINESS_REQUIREMENTS = 1 // outreach_count >= 100

/** Last N calendar days of the challenge through member's local today. */
export function getRecentChallengeDates(
  startDate: string,
  memberToday: string,
  maxDays = 14
): string[] {
  if (memberToday < startDate) return []
  const all = getDatesBetween(startDate, memberToday)
  return all.length <= maxDays ? all : all.slice(-maxDays)
}

export function getDayNumber(startDate: string): number {
  const start = new Date(startDate + 'T00:00:00')
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diff = Math.floor((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
  if (diff < 0) return 0
  return Math.min(diff + 1, TOTAL_DAYS)
}

export function getDaysUntilStart(startDate: string): number {
  const start = new Date(startDate + 'T00:00:00')
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diff = Math.ceil((start.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  return Math.max(0, diff)
}

export function challengeHasStarted(startDate: string): boolean {
  const start = new Date(startDate + 'T00:00:00')
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return today >= start
}

export function getDaysRemaining(startDate: string, totalDays = TOTAL_DAYS): number {
  const dayNum = getDayNumber(startDate)
  if (dayNum === 0) return totalDays
  return Math.max(0, totalDays - dayNum + 1)
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

export function hasProgressPicture(log: DailyLog | null): boolean {
  return !!log?.progress_picture_url?.trim()
}

/** True when the user has saved any real progress for the day. */
export function hasLoggedActivity(log: DailyLog | null): boolean {
  if (!log) return false
  return (
    log.diet_complete ||
    log.outdoor_workout_complete ||
    log.water_oz > 0 ||
    log.pages_read > 0 ||
    hasReadingLesson(log) ||
    hasProgressPicture(log) ||
    log.outreach_count > 0
  )
}

export function isLogComplete(log: DailyLog | null, challengeType: ChallengeType = 'life'): boolean {
  if (!log || !hasLoggedActivity(log)) return false
  if (challengeType === 'business') {
    return log.outreach_count >= OUTREACH_GOAL
  }
  return (
    log.diet_complete &&
    log.outdoor_workout_complete &&
    log.water_oz >= WATER_GOAL_OZ &&
    log.pages_read >= READING_GOAL_PAGES &&
    hasProgressPicture(log)
  )
}

export function countMetrics(log: DailyLog | null, challengeType: ChallengeType = 'life'): number {
  if (!log) return 0
  if (challengeType === 'business') {
    return log.outreach_count >= OUTREACH_GOAL ? 1 : 0
  }
  let n = 0
  if (log.diet_complete) n++
  if (log.outdoor_workout_complete) n++
  if (log.water_oz >= WATER_GOAL_OZ) n++
  if (log.pages_read >= READING_GOAL_PAGES) n++
  return n
}

export function getGardenColor(log: DailyLog | null, challengeType: ChallengeType = 'life'): string {
  if (!log) return '#e5e7eb'
  if (challengeType === 'business') {
    if (log.outreach_count >= OUTREACH_GOAL) return '#0d9488'
    if (log.outreach_count >= 50) return '#5eead4'
    if (log.outreach_count > 0) return '#fbbf24'
    return '#e5e7eb'
  }
  const m = countMetrics(log) + (hasProgressPicture(log) ? 1 : 0)
  if (m === 5) return '#0d9488'
  if (m >= 3) return '#5eead4'
  if (m >= 1) return '#fbbf24'
  return '#e5e7eb'
}

export function getDatesBetween(start: string, end: string): string[] {
  const dates: string[] = []
  const cur = new Date(start + 'T00:00:00')
  const endDate = new Date(end + 'T00:00:00')
  while (cur <= endDate) {
    dates.push(cur.toLocaleDateString('en-CA'))
    cur.setDate(cur.getDate() + 1)
  }
  return dates
}

export const TIMEZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Phoenix',
  'America/Anchorage',
  'Pacific/Honolulu',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Australia/Sydney',
  'UTC',
]
