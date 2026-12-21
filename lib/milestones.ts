import type { DailyLog, ChallengeType } from '@/types'
import {
  WATER_GOAL_OZ,
  READING_GOAL_PAGES,
  OUTREACH_GOAL,
  hasProgressPicture,
  isLogComplete,
} from '@/lib/utils'

/** One Slack/toast alert per tracking metric when its threshold is first reached that day. */
export type TrackingMilestoneId =
  | 'diet'
  | 'outdoor'
  | 'water'
  | 'reading_pages'
  | 'photo'
  | 'outreach_goal'

export const TRACKING_MILESTONES: TrackingMilestoneId[] = [
  'diet',
  'outdoor',
  'water',
  'reading_pages',
  'photo',
  'outreach_goal',
]

export function isTrackingMilestoneReached(
  log: DailyLog | null,
  id: TrackingMilestoneId
): boolean {
  if (!log) return false
  switch (id) {
    case 'diet':
      return log.diet_complete
    case 'outdoor':
      return log.outdoor_workout_complete
    case 'water':
      return log.water_oz >= WATER_GOAL_OZ
    case 'reading_pages':
      return log.pages_read >= READING_GOAL_PAGES
    case 'photo':
      return hasProgressPicture(log)
    case 'outreach_goal':
      return log.challenge_type === 'business' && log.outreach_count >= OUTREACH_GOAL
    default:
      return false
  }
}

export function detectNewTrackingMilestones(
  prev: DailyLog | null,
  next: DailyLog
): TrackingMilestoneId[] {
  return TRACKING_MILESTONES.filter(
    id => isTrackingMilestoneReached(next, id) && !isTrackingMilestoneReached(prev, id)
  )
}

export function milestoneToastMessage(
  firstName: string,
  id: TrackingMilestoneId,
  log: DailyLog
): string {
  switch (id) {
    case 'diet':
      return `🥗 ${firstName} completed dietary compliance`
    case 'outdoor':
      return `🏃 ${firstName} finished the outdoor workout`
    case 'water':
      return `💧 ${firstName} hit the water goal (${log.water_oz} oz)`
    case 'reading_pages':
      return `📖 ${firstName} reached ${READING_GOAL_PAGES} pages read`
    case 'photo':
      return `📸 ${firstName} uploaded their progress photo`
    case 'outreach_goal':
      return `🎯 ${firstName} hit ${OUTREACH_GOAL} outreach points`
    default:
      return `${firstName} made progress`
  }
}

export function milestoneSlackLine(
  firstName: string,
  lastName: string,
  id: TrackingMilestoneId,
  log: DailyLog
): string {
  const full = `*${firstName} ${lastName}*`
  switch (id) {
    case 'diet':
      return `🥗 ${full} — Diet goal complete`
    case 'outdoor':
      return `🏃 ${full} — Outdoor workout complete`
    case 'water':
      return `💧 ${full} — Water goal (${log.water_oz} oz)`
    case 'reading_pages':
      return `📖 ${full} — ${log.pages_read} pages read`
    case 'photo':
      return `📸 ${full} — Progress photo uploaded`
    case 'outreach_goal':
      return `🎯 ${full} — Business track: ${log.outreach_count} outreach points`
    default:
      return `${full} — Progress update`
  }
}

export async function notifyMilestones(
  logDate: string,
  milestones: TrackingMilestoneId[],
  challengeType: ChallengeType = 'life'
): Promise<void> {
  const tracking = milestones.filter(m => TRACKING_MILESTONES.includes(m))
  if (tracking.length === 0) return
  try {
    await fetch('/api/milestone-notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ log_date: logDate, milestones: tracking, challenge_type: challengeType }),
    })
  } catch {
    // Non-blocking
  }
}

/** @deprecated Used only for internal checks */
export function isDayCompleteMilestone(log: DailyLog | null): boolean {
  return isLogComplete(log)
}
