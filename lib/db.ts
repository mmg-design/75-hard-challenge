import { createClient } from './supabase'
import { getTodayDate, getYesterdayDate } from './utils'
import type { DailyLog, Profile, Streak, ChallengeSettings, MemberWithStats, ChallengeType } from '@/types'

export async function getProfile(userId: string): Promise<Profile | null> {
  const supabase = createClient()
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single()
  return data
}

export async function updateProfile(userId: string, updates: Partial<Profile>) {
  const supabase = createClient()
  return supabase
    .from('profiles')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', userId)
}

export async function getAllActiveProfiles(): Promise<Profile[]> {
  const supabase = createClient()
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('is_active', true)
    .order('first_name')
  return data ?? []
}

export async function getAllProfiles(): Promise<Profile[]> {
  const supabase = createClient()
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .order('first_name')
  return data ?? []
}

export async function getDailyLog(userId: string, date: string, challengeType?: string): Promise<DailyLog | null> {
  const supabase = createClient()
  let query = supabase
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .eq('log_date', date)
  if (challengeType) query = query.eq('challenge_type', challengeType)
  const { data, error } = await query.maybeSingle()
  if (error) return null
  return data
}

export async function upsertDailyLog(log: Omit<DailyLog, 'id' | 'created_at' | 'updated_at'>) {
  const supabase = createClient()
  const payload = {
    ...log,
    challenge_type: log.challenge_type ?? 'life',
    outreach_count: log.outreach_count ?? 0,
    outreach_details: log.outreach_details ?? {},
    reading_lesson: log.reading_lesson?.trim() || null,
    progress_picture_url: log.progress_picture_url?.trim() || null,
    updated_at: new Date().toISOString(),
  }
  const { data, error } = await supabase
    .from('daily_logs')
    .upsert(payload, { onConflict: 'user_id,log_date,challenge_type' })
    .select()
    .single()
  return { data, error }
}

export async function getUserLogsByType(
  userId: string,
  challengeType: ChallengeType,
  startDate?: string
): Promise<DailyLog[]> {
  const supabase = createClient()
  let query = supabase
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .eq('challenge_type', challengeType)
    .order('log_date', { ascending: false })
  if (startDate) query = query.gte('log_date', startDate)
  const { data } = await query
  return data ?? []
}

export async function getUserLogs(userId: string, startDate?: string): Promise<DailyLog[]> {
  const supabase = createClient()
  let query = supabase
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .order('log_date', { ascending: false })
  if (startDate) query = query.gte('log_date', startDate)
  const { data } = await query
  return data ?? []
}

export async function getStreak(userId: string, challengeType: ChallengeType = 'life'): Promise<Streak | null> {
  const supabase = createClient()
  const { data } = await supabase
    .from('streaks')
    .select('*')
    .eq('user_id', userId)
    .eq('challenge_type', challengeType)
    .maybeSingle()
  return data
}

export async function getAllStreaks(): Promise<Streak[]> {
  const supabase = createClient()
  const { data } = await supabase
    .from('streaks')
    .select('*')
  return data ?? []
}

export async function getChallengeSettings(): Promise<ChallengeSettings | null> {
  const supabase = createClient()
  const { data } = await supabase
    .from('challenge_settings')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1)
    .single()
  return data
}

export async function updateChallengeSettings(id: string, updates: Partial<ChallengeSettings>) {
  const supabase = createClient()
  return supabase
    .from('challenge_settings')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
}

export async function getMembersWithStats(challengeType: ChallengeType = 'life'): Promise<MemberWithStats[]> {
  const supabase = createClient()

  const [{ data: profiles }, { data: streaks }] = await Promise.all([
    supabase.from('profiles').select('*').eq('is_active', true),
    supabase.from('streaks').select('*').eq('challenge_type', challengeType),
  ])

  const activeProfiles = profiles ?? []
  const datesNeeded = new Set<string>()
  for (const p of activeProfiles) {
    datesNeeded.add(getTodayDate(p.timezone))
    datesNeeded.add(getYesterdayDate(p.timezone))
  }

  const dateList = Array.from(datesNeeded)
  const { data: logs } = dateList.length > 0
    ? await supabase
        .from('daily_logs')
        .select('*')
        .in('log_date', dateList)
        .eq('challenge_type', challengeType)
    : { data: [] as DailyLog[] }

  const logByUserDate = new Map<string, DailyLog>()
  for (const l of logs ?? []) {
    logByUserDate.set(`${l.user_id}:${l.log_date}`, l)
  }

  const streakMap = new Map((streaks ?? []).map((s: Streak) => [s.user_id, s]))

  return activeProfiles.map((p: Profile) => {
    const today = getTodayDate(p.timezone)
    const yesterday = getYesterdayDate(p.timezone)
    return {
      ...p,
      streak: streakMap.get(p.id) ?? null,
      today_log: logByUserDate.get(`${p.id}:${today}`) ?? null,
      yesterday_log: logByUserDate.get(`${p.id}:${yesterday}`) ?? null,
    }
  })
}

export async function uploadProfilePicture(userId: string, file: File): Promise<string> {
  const supabase = createClient()
  const ext = file.name.split('.').pop()
  const path = `${userId}/avatar.${ext}`
  const { error } = await supabase.storage
    .from('profile-pictures')
    .upload(path, file, { upsert: true })
  if (error) throw error
  const { data } = supabase.storage.from('profile-pictures').getPublicUrl(path)
  return data.publicUrl
}

export async function uploadProgressPicture(userId: string, date: string, file: File): Promise<string> {
  const supabase = createClient()
  const ext = file.name.split('.').pop()
  const path = `${userId}/${date}.${ext}`
  const { error } = await supabase.storage
    .from('progress-pictures')
    .upload(path, file, { upsert: true })
  if (error) throw error
  const { data } = supabase.storage.from('progress-pictures').getPublicUrl(path)
  return data.publicUrl
}

export async function insertAuditLog(
  adminId: string,
  action: string,
  targetUserId?: string,
  details?: Record<string, unknown>
) {
  const supabase = createClient()
  return supabase.from('audit_logs').insert({
    admin_id: adminId,
    target_user_id: targetUserId ?? null,
    action,
    details: details ?? null,
  })
}

export async function getAuditLogs() {
  const supabase = createClient()
  const { data } = await supabase
    .from('audit_logs')
    .select(`*, profiles:admin_id(first_name, last_name), target:target_user_id(first_name, last_name)`)
    .order('created_at', { ascending: false })
    .limit(100)
  return data ?? []
}
