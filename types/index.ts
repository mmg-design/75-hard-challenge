export type ChallengeType = 'life' | 'business'

export interface Profile {
  id: string
  email: string
  first_name: string
  last_name: string
  profile_picture_url: string | null
  bio: string | null
  diet_guidelines: string | null
  timezone: string
  is_admin: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface DailyLog {
  id: string
  user_id: string
  log_date: string
  challenge_type: ChallengeType
  diet_complete: boolean
  outdoor_workout_complete: boolean
  indoor_workout_complete: boolean
  water_oz: number
  pages_read: number
  progress_picture_url: string | null
  outreach_count: number
  /** Count per outreach type key (email, cold_call, ...). Business track only. */
  outreach_details: Record<string, number>
  /** Optional note on what was learned from the day's reading. Life track only. */
  reading_lesson: string | null
  created_at: string
  updated_at: string
}

export interface Streak {
  id: string
  user_id: string
  challenge_type: ChallengeType
  current_streak: number
  longest_streak: number
  total_days_completed: number
  last_logged_date: string | null
  updated_at: string
}

export interface ChallengeSettings {
  id: string
  start_date: string
  end_date: string
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface AuditLog {
  id: string
  admin_id: string
  target_user_id: string | null
  action: string
  details: Record<string, unknown> | null
  created_at: string
}

export interface MemberWithStats extends Profile {
  streak: Streak | null
  today_log: DailyLog | null
  yesterday_log: DailyLog | null
}

export type MetricCompletion = {
  diet: boolean
  outdoor_workout: boolean
  indoor_workout: boolean
  water: boolean
  reading: boolean
  picture: boolean
}

export function isFullyComplete(log: DailyLog | null, challengeType: ChallengeType = 'life'): boolean {
  if (!log) return false
  if (challengeType === 'business') {
    return log.outreach_count >= 100
  }
  return (
    log.diet_complete &&
    log.outdoor_workout_complete &&
    log.water_oz >= 64 &&
    log.pages_read >= 10 &&
    log.progress_picture_url !== null
  )
}

export function countCompletedMetrics(log: DailyLog | null, challengeType: ChallengeType = 'life'): number {
  if (!log) return 0
  if (challengeType === 'business') {
    return log.outreach_count >= 100 ? 1 : 0
  }
  let count = 0
  if (log.diet_complete) count++
  if (log.outdoor_workout_complete) count++
  if (log.water_oz >= 64) count++
  if (log.pages_read >= 10) count++
  return count
}
