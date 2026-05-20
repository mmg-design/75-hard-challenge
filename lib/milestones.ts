import type { DailyLog } from '@/types'
import {
  WATER_GOAL_OZ,
  READING_GOAL_PAGES,
  hasProgressPicture,
  hasReadingLesson,
  meetsReadingGoal,
  isLogComplete,
} from '@/lib/utils'

export type MilestoneId =
  | 'diet'
  | 'outdoor'
  | 'indoor'
  | 'water'
  | 'reading_pages'
  | 'reading_lesson'
  | 'photo'
  | 'day_complete'

export const MILESTONE_ORDER: MilestoneId[] = [
  'diet',
  'outdoor',
  'indoor',
  'water',
  'reading_pages',
  'reading_lesson',
  'photo',
  'day_complete',
]

export function isMilestoneReached(log: DailyLog | null, id: MilestoneId): boolean {
  if (!log) return false
  switch (id) {
    case 'diet':
      return log.diet_complete
    case 'outdoor':
      return log.outdoor_workout_complete
    case 'indoor':
      return log.indoor_workout_complete
    case 'water':
      return log.water_oz >= WATER_GOAL_OZ
    case 'reading_pages':
      return log.pages_read >= READING_GOAL_PAGES
    case 'reading_lesson':
      return log.pages_read >= READING_GOAL_PAGES && hasReadingLesson(log)
    case 'photo':
      return hasProgressPicture(log)
    case 'day_complete':
      return isLogComplete(log)
    default:
      return false
  }
}

export function detectNewMilestones(
  prev: DailyLog | null,
  next: DailyLog
): MilestoneId[] {
  return MILESTONE_ORDER.filter(
    id => isMilestoneReached(next, id) && !isMilestoneReached(prev, id)
  )
}

export function milestoneToastMessage(
  firstName: string,
  id: MilestoneId,
  log: DailyLog
): string {
  const name = firstName
  switch (id) {
    case 'diet':
      return `🥗 ${name} completed dietary compliance`
    case 'outdoor':
      return `🏃 ${name} finished the outdoor workout`
    case 'indoor':
      return `🏋️ ${name} finished the indoor workout`
    case 'water':
      return `💧 ${name} hit the water goal (${log.water_oz} oz)`
    case 'reading_pages':
      return `📖 ${name} reached ${READING_GOAL_PAGES} pages read`
    case 'reading_lesson':
      return `📝 ${name} shared today's reading lesson`
    case 'photo':
      return `📸 ${name} uploaded their progress photo`
    case 'day_complete':
      return `🏆 ${name} completed all requirements for the day!`
    default:
      return `${name} made progress`
  }
}

export function milestoneSlackLine(
  firstName: string,
  lastName: string,
  id: MilestoneId,
  log: DailyLog
): string {
  const full = `*${firstName} ${lastName}*`
  switch (id) {
    case 'diet':
      return `🥗 ${full} — Diet goal complete`
    case 'outdoor':
      return `🏃 ${full} — Outdoor workout complete`
    case 'indoor':
      return `🏋️ ${full} — Indoor workout complete`
    case 'water':
      return `💧 ${full} — Water goal (${log.water_oz} oz)`
    case 'reading_pages':
      return `📖 ${full} — ${log.pages_read} pages read`
    case 'reading_lesson':
      return `📝 ${full} — Reading lesson submitted`
    case 'photo':
      return `📸 ${full} — Progress photo uploaded`
    case 'day_complete':
      return `🏆 ${full} — *Full day complete!*`
    default:
      return `${full} — Progress update`
  }
}

export async function notifyMilestones(
  logDate: string,
  milestones: MilestoneId[]
): Promise<void> {
  if (milestones.length === 0) return
  try {
    await fetch('/api/milestone-notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ log_date: logDate, milestones }),
    })
  } catch {
    // Non-blocking; dashboard realtime still updates the group
  }
}
