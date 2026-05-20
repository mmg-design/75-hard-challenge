import { DailyLog } from '@/types'

export const CHALLENGE_START = '2026-05-20'
export const CHALLENGE_END = '2026-07-03'
export const TOTAL_DAYS = 75
export const WATER_GOAL_OZ = 64
export const WATER_MAX_OZ = 128
export const READING_GOAL_PAGES = 10
export const READING_LESSON_MAX_CHARS = 500
/** Challenge calendar (dashboard day counter, recap cron). */
export const CHALLENGE_TIMEZONE = 'America/Denver'

/** Supabase may return `2026-05-19` or `2026-05-19T00:00:00+00:00` — always use YYYY-MM-DD. */
export function normalizeLogDate(value: string): string {
  return String(value).slice(0, 10)
}

export function getTodayDate(timezone = CHALLENGE_TIMEZONE): string {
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

/** Count of 6 tracked requirements for day complete (lesson is optional, not counted). */
export function countAllRequirements(log: DailyLog | null): number {
  return countMetrics(log) + (hasProgressPicture(log) ? 1 : 0)
}

export const TOTAL_REQUIREMENTS = 6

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

function daysBetweenCalendarDates(start: string, end: string): number {
  const s = new Date(start + 'T12:00:00')
  const e = new Date(end + 'T12:00:00')
  return Math.floor((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24))
}

export function getDayNumber(
  startDate: string,
  timezone: string = CHALLENGE_TIMEZONE
): number {
  const today = getTodayDate(timezone)
  if (today < startDate) return 0
  return Math.min(daysBetweenCalendarDates(startDate, today) + 1, TOTAL_DAYS)
}

export function getDaysUntilStart(
  startDate: string,
  timezone: string = CHALLENGE_TIMEZONE
): number {
  const today = getTodayDate(timezone)
  if (today >= startDate) return 0
  return daysBetweenCalendarDates(today, startDate)
}

export function challengeHasStarted(
  startDate: string,
  timezone: string = CHALLENGE_TIMEZONE
): boolean {
  return getTodayDate(timezone) >= startDate
}

// Days remaining = challenge days not yet completed (counts from today forward)
export function getDaysRemaining(startDate: string, totalDays = TOTAL_DAYS): number {
  const dayNum = getDayNumber(startDate)
  if (dayNum === 0) return totalDays // hasn't started yet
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

/** True when the user has saved any real progress for the day (not an empty auto-draft). */
export function hasLoggedActivity(log: DailyLog | null): boolean {
  if (!log) return false
  return (
    log.diet_complete ||
    log.outdoor_workout_complete ||
    log.indoor_workout_complete ||
    log.water_oz > 0 ||
    log.pages_read > 0 ||
    hasReadingLesson(log) ||
    hasProgressPicture(log)
  )
}

export function isLogComplete(log: DailyLog | null): boolean {
  if (!log || !hasLoggedActivity(log)) return false
  return (
    log.diet_complete &&
    log.outdoor_workout_complete &&
    log.indoor_workout_complete &&
    log.water_oz >= WATER_GOAL_OZ &&
    log.pages_read >= READING_GOAL_PAGES &&
    hasProgressPicture(log)
  )
}

export function countMetrics(log: DailyLog | null): number {
  if (!log) return 0
  let n = 0
  if (log.diet_complete) n++
  if (log.outdoor_workout_complete) n++
  if (log.indoor_workout_complete) n++
  if (log.water_oz >= WATER_GOAL_OZ) n++
  if (log.pages_read >= READING_GOAL_PAGES) n++
  return n
}

export function getGardenColor(log: DailyLog | null): string {
  if (!log) return '#e5e7eb' // gray
  const m = countMetrics(log)
  if (m === 5) return '#0d9488' // teal-600 all complete
  if (m >= 3) return '#5eead4' // teal-300 partial
  if (m >= 1) return '#fbbf24' // amber-400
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
