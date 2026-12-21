'use client'

import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { Salad, Footprints, Droplets, BookOpen, Camera, Mail, Phone, Video, CalendarDays, Link2, MessageCircle, Users } from 'lucide-react'
import type { MemberWithStats, DailyLog, ChallengeType } from '@/types'
import { upsertDailyLog } from '@/lib/db'
import { notifyMilestones } from '@/lib/milestones'
import {
  isLogComplete,
  countMetrics,
  countAllRequirements,
  formatDate,
  hasLoggedActivity,
  hasProgressPicture,
  getTodayDate,
  getYesterdayDate,
  getRecentChallengeDates,
  TOTAL_REQUIREMENTS,
  TOTAL_BUSINESS_REQUIREMENTS,
  WATER_GOAL_OZ,
  READING_GOAL_PAGES,
  OUTREACH_GOAL,
  OUTREACH_TYPES,
  calcOutreachCount,
} from '@/lib/utils'

interface Props {
  member: MemberWithStats
  rank: number
  recentLogs: DailyLog[]
  startDate: string
  challengeType?: ChallengeType
  currentUserId?: string
  onLogUpdated?: () => void
}

const LIFE_METRICS = [
  { key: 'diet', label: 'Diet', Icon: Salad, done: (l: DailyLog) => l.diet_complete, value: () => '' },
  { key: 'outdoor', label: 'Workout', Icon: Footprints, done: (l: DailyLog) => l.outdoor_workout_complete, value: () => '' },
  { key: 'water', label: 'Water', Icon: Droplets, done: (l: DailyLog) => l.water_oz >= WATER_GOAL_OZ, value: (l: DailyLog) => `${l.water_oz}oz` },
  { key: 'reading', label: 'Pages', Icon: BookOpen, done: (l: DailyLog) => l.pages_read >= READING_GOAL_PAGES, value: (l: DailyLog) => `${l.pages_read}p` },
  { key: 'photo', label: 'Photo', Icon: Camera, done: (l: DailyLog) => hasProgressPicture(l), value: () => '' },
]

const OUTREACH_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  email: Mail,
  cold_call: Phone,
  video_dm: Video,
  meeting: CalendarDays,
  li_connect: Link2,
  text_dm: MessageCircle,
  referral: Users,
}

// ── Confetti particles (mini version for card) ────────────────────────────────
interface CardParticle { id: number; x: number; y: number; tx: number; ty: number; rot: number; dur: number; color: string }
const CONFETTI_COLORS = ['#4F46E5', '#0D9488', '#F59E0B', '#EC4899', '#10B981', '#6366F1']

function CardConfetti({ particles }: { particles: CardParticle[] }) {
  return (
    <div className="fixed inset-0 pointer-events-none z-50" aria-hidden>
      {particles.map(p => (
        <div
          key={p.id}
          className="confetti-particle"
          style={{
            left: p.x,
            top: p.y,
            background: p.color,
            '--tx': `${p.tx}px`,
            '--ty': `${p.ty}px`,
            '--rot': `${p.rot}deg`,
            '--dur': `${p.dur}ms`,
          } as React.CSSProperties}
        />
      ))}
    </div>
  )
}

export default function MemberCard({ member, rank, recentLogs, startDate, challengeType = 'life', currentUserId, onLogUpdated }: Props) {
  const isBusiness = challengeType === 'business'
  const isOwnCard = currentUserId === member.id
  const streak = member.streak
  const todayLog = member.today_log
  const memberToday = getTodayDate(member.timezone)
  const memberYesterday = getYesterdayDate(member.timezone)
  const totalCompleted = streak?.total_days_completed ?? 0
  const currentStreak = streak?.current_streak ?? 0
  const requirementsToday = countAllRequirements(todayLog, challengeType)
  const totalReqs = isBusiness ? TOTAL_BUSINESS_REQUIREMENTS : TOTAL_REQUIREMENTS
  const todayHasActivity = hasLoggedActivity(todayLog)
  const todayComplete = isLogComplete(todayLog, challengeType)
  const progressPct = Math.round((totalCompleted / 75) * 100)

  const yesterdayComplete = isLogComplete(member.yesterday_log, challengeType)
  const missedYesterday =
    memberToday > startDate &&
    memberYesterday >= startDate &&
    !yesterdayComplete

  const logByDate = new Map(
    recentLogs.filter(l => hasLoggedActivity(l)).map(l => [l.log_date, l])
  )
  const historyDates = getRecentChallengeDates(startDate, memberToday)

  // ── Inline self-logging (business track) ────────────────────────────────────
  // Saved breakdown comes from the database; `pending` holds taps not yet confirmed saved.
  const savedDetails = todayLog?.outreach_details ?? {}
  const [pending, setPending] = useState<Record<string, number> | null>(null)
  const [saving, setSaving] = useState(false)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [particles, setParticles] = useState<CardParticle[]>([])
  const particleIdRef = useRef(0)

  // Once the refreshed log matches what we sent, drop the optimistic copy.
  useEffect(() => {
    if (pending && JSON.stringify(savedDetails) === JSON.stringify(pending)) setPending(null)
  }, [pending, savedDetails])

  const details = pending ?? savedDetails
  const displayOutreachCount = pending ? calcOutreachCount(pending) : (todayLog?.outreach_count ?? 0)

  function fireCardConfetti(e: React.MouseEvent) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const newParticles: CardParticle[] = Array.from({ length: 12 }, (_, i) => {
      const angle = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.5
      const dist = 50 + Math.random() * 60
      return {
        id: particleIdRef.current++,
        x: cx - 4,
        y: cy - 4,
        tx: Math.cos(angle) * dist,
        ty: Math.sin(angle) * dist + 20,
        rot: (Math.random() - 0.5) * 540,
        dur: 500 + Math.random() * 250,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      }
    })
    setParticles(prev => [...prev, ...newParticles])
    setTimeout(() => setParticles(prev => prev.filter(p => !newParticles.find(n => n.id === p.id))), 850)
  }

  function incrementOutreach(key: string, e: React.MouseEvent) {
    if (!isOwnCard || !currentUserId) return
    fireCardConfetti(e)
    const before = calcOutreachCount(details)
    const next = { ...details, [key]: (details[key] ?? 0) + 1 }
    setPending(next)

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(async () => {
      setSaving(true)
      const total = calcOutreachCount(next)
      const { error } = await upsertDailyLog({
        user_id: currentUserId,
        log_date: memberToday,
        challenge_type: 'business',
        diet_complete: false,
        outdoor_workout_complete: false,
        indoor_workout_complete: false,
        water_oz: 0,
        pages_read: 0,
        progress_picture_url: null,
        outreach_count: total,
        outreach_details: next,
        reading_lesson: null,
      })
      setSaving(false)
      if (error) { setPending(null); return }
      if (before < OUTREACH_GOAL && total >= OUTREACH_GOAL) {
        void notifyMilestones(memberToday, ['outreach_goal'], 'business')
      }
      onLogUpdated?.()
    }, 700)
  }

  return (
    <div className={`glass rounded-3xl overflow-hidden transition-shadow duration-300 hover:shadow-lg ${
      todayComplete && !missedYesterday
        ? isBusiness ? 'ring-1 ring-indigo-200' : 'ring-1 ring-teal-200'
        : ''
    }`} style={{ boxShadow: 'var(--shadow-card)' }}>

      <CardConfetti particles={particles} />

      <div className="p-5 pb-4">
        <div className="flex items-center gap-3.5">
          <div className={`text-xs font-bold w-5 text-center shrink-0 ${rank <= 3 ? (isBusiness ? 'text-indigo-500' : 'text-teal-600') : 'text-gray-400'}`}>
            #{rank}
          </div>

          <Link href={`/profile/${member.id}`} className="relative shrink-0">
            {member.profile_picture_url ? (
              <img
                src={member.profile_picture_url}
                alt={member.first_name}
                className="w-12 h-12 rounded-full object-cover ring-1 ring-black/10 hover:opacity-90"
              />
            ) : (
              <div className={`w-12 h-12 rounded-full flex items-center justify-center text-base font-semibold ${
                isBusiness ? 'bg-indigo-100 text-indigo-600' : 'bg-teal-100 text-teal-700'
              }`}>
                {member.first_name[0]}
              </div>
            )}
            {todayComplete && (
              <div className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center ${
                isBusiness ? 'bg-indigo-500' : 'bg-teal-500'
              }`}>
                <span className="text-white text-xs leading-none">✓</span>
              </div>
            )}
          </Link>

          <div className="flex-1 min-w-0">
            <Link href={`/profile/${member.id}`} className="hover:underline">
              <p className="font-semibold text-gray-900 text-[15px] tracking-tight truncate">
                {member.first_name} {member.last_name}
                {isOwnCard && <span className="ml-1.5 text-xs font-normal text-gray-400">you</span>}
              </p>
            </Link>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className={`text-sm font-bold flex items-center gap-1 ${isBusiness ? 'text-indigo-500' : 'text-orange-500'}`}>
                <span>{currentStreak}</span>
                <span className="text-xs font-normal text-gray-400">streak</span>
              </span>
              {missedYesterday && (
                <span className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">
                  Missed {formatDate(memberYesterday)}
                </span>
              )}
            </div>
          </div>

          {!isOwnCard && (
            <Link
              href={`/profile/${member.id}`}
              className={`shrink-0 text-xs font-medium rounded-full px-3.5 py-1.5 ${
                isBusiness
                  ? 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'
                  : 'bg-teal-50 text-teal-700 hover:bg-teal-100'
              }`}
            >
              View →
            </Link>
          )}
          {isOwnCard && saving && (
            <span className="shrink-0 text-xs text-gray-400">Saving…</span>
          )}
        </div>

        <div className="mt-4 ml-8">
          <div className="flex justify-between text-xs text-gray-400 mb-1.5 tabular-nums">
            <span>{totalCompleted}/75 days complete</span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all ${isBusiness ? 'bg-indigo-400' : 'bg-teal-500'}`} style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </div>

      {/* Today's metrics */}
      <div className="px-5 pb-5">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-[0.08em]">
            Today · {formatDate(memberToday)}
          </span>
          {(todayHasActivity || pending !== null) ? (
            <span className={`text-xs font-semibold rounded-full px-2 py-0.5 ${
              todayComplete || displayOutreachCount >= OUTREACH_GOAL
                ? isBusiness ? 'bg-indigo-100 text-indigo-600' : 'bg-teal-100 text-teal-700'
                : 'bg-amber-100 text-amber-700'
            }`}>
              {todayComplete || displayOutreachCount >= OUTREACH_GOAL ? '✓ Day complete' : `${requirementsToday}/${totalReqs}`}
            </span>
          ) : (
            <span className="text-xs text-gray-400">Not logged yet</span>
          )}
        </div>

        {isBusiness ? (
          /* Business track: outreach count + per-type breakdown / inline logging */
          <div className="space-y-3">
            {/* Total progress bar */}
            <div className="glass-inset rounded-2xl p-3.5">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs text-gray-400">Outreaches today</p>
                <p className={`text-base font-semibold tabular-nums ${displayOutreachCount >= OUTREACH_GOAL ? 'text-indigo-500' : 'text-gray-800'}`}>
                  {displayOutreachCount} / {OUTREACH_GOAL}
                </p>
              </div>
              <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${displayOutreachCount >= OUTREACH_GOAL ? 'bg-indigo-500' : 'bg-indigo-400'}`}
                  style={{ width: `${Math.min(100, (displayOutreachCount / OUTREACH_GOAL) * 100)}%` }}
                />
              </div>
            </div>

            {/* Per-type breakdown */}
            <div className="grid grid-cols-4 gap-2">
              {OUTREACH_TYPES.map(type => {
                const Icon = OUTREACH_ICON_MAP[type.key]
                const localCount = details[type.key] ?? 0
                const hasAny = localCount > 0
                return isOwnCard ? (
                  /* Own card: tappable + button */
                  <button
                    key={type.key}
                    onClick={(e) => incrementOutreach(type.key, e)}
                    className={`flex flex-col items-center rounded-2xl py-2.5 px-1 text-center transition-all active:scale-95 select-none ${
                      hasAny
                        ? 'bg-indigo-50 ring-1 ring-indigo-200 hover:bg-indigo-100'
                        : 'glass-inset hover:bg-white/60'
                    }`}
                    title={`+1 ${type.label}${type.points > 1 ? ` (${type.points}pts)` : ''}`}
                  >
                    {Icon && <Icon className={`w-3.5 h-3.5 mb-0.5 ${hasAny ? 'text-indigo-500' : 'text-gray-400'}`} />}
                    <span className={`text-xs font-bold leading-none ${hasAny ? 'text-indigo-600' : 'text-gray-500'}`}>
                      {hasAny ? localCount : '+'}
                    </span>
                    <span className="text-xs text-gray-400 leading-tight mt-0.5 truncate w-full">{type.label}</span>
                  </button>
                ) : (
                  /* Other member: read-only */
                  <div
                    key={type.key}
                    className={`flex flex-col items-center rounded-2xl py-2.5 px-1 text-center ${hasAny ? 'bg-indigo-50/70 ring-1 ring-indigo-100' : 'glass-inset'}`}
                  >
                    {Icon && <Icon className={`w-3.5 h-3.5 mb-0.5 ${hasAny ? 'text-indigo-500' : 'text-gray-300'}`} />}
                    <span className={`text-xs font-bold leading-none tabular-nums ${hasAny ? 'text-indigo-600' : 'text-gray-400'}`}>{hasAny ? localCount : '0'}</span>
                    <span className="text-xs text-gray-400 leading-tight mt-0.5 truncate w-full">{type.label}</span>
                  </div>
                )
              })}
            </div>
            {isOwnCard && (
              <p className="text-xs text-gray-400 text-center">Tap a type to log +1</p>
            )}
          </div>
        ) : (
          /* Life track: 5 metric tiles */
          <div className="grid grid-cols-5 gap-2">
            {LIFE_METRICS.map(m => {
              const done = todayHasActivity && todayLog ? m.done(todayLog) : null
              const val = todayHasActivity && todayLog ? m.value(todayLog) : ''
              return (
                <div
                  key={m.key}
                  className={`flex flex-col items-center rounded-2xl py-2.5 px-0.5 text-center ${
                    done === null
                      ? 'glass-inset'
                      : done
                      ? 'bg-teal-50'
                      : 'bg-red-50'
                  }`}
                >
                  <m.Icon className={`w-4 h-4 ${done === null ? 'text-gray-300' : done ? 'text-teal-500' : 'text-red-400'}`} />
                  <span className={`text-xs font-semibold mt-0.5 ${
                    done === null ? 'text-gray-400' : done ? 'text-teal-600' : 'text-red-500'
                  }`}>
                    {done === null ? '—' : done ? '✓' : '✗'}
                  </span>
                  {val ? (
                    <span className="text-xs text-gray-400 leading-tight mt-0.5">{val}</span>
                  ) : (
                    <span className="text-xs text-gray-400 leading-tight mt-0.5 truncate w-full">{m.label}</span>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Recent days history */}
      <div className="border-t border-black/[0.06] px-5 pb-5 pt-4">
        <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-[0.08em] mb-2">Recent days</p>
        {memberToday < startDate ? (
          <p className="text-xs text-gray-400">Challenge has not started yet</p>
        ) : historyDates.length === 0 ? (
          <p className="text-xs text-gray-400">No days yet</p>
        ) : (
          <div className="overflow-x-auto -mx-1 px-1">
            <div className="flex gap-2 pb-1 min-w-max">
              {historyDates.map(date => {
                const log = logByDate.get(date) ?? null
                const hasActivity = hasLoggedActivity(log)
                const complete = isLogComplete(log, challengeType)
                const n = countMetrics(log, challengeType)
                const [month, day] = formatDate(date).split(' ')
                const isToday = date === memberToday

                let tileClass: string
                let tileContent: string

                if (!hasActivity) {
                  tileClass = 'bg-gray-100 text-gray-400 border border-black/[0.08]'
                  tileContent = '—'
                } else if (complete) {
                  tileClass = isBusiness ? 'bg-indigo-500 text-white' : 'bg-teal-500 text-white'
                  tileContent = '✓'
                } else if (n >= 3) {
                  tileClass = isBusiness ? 'bg-indigo-100 text-indigo-600 border border-indigo-200' : 'bg-teal-100 text-teal-600 border border-teal-200'
                  tileContent = String(n)
                } else {
                  tileClass = 'bg-amber-100 text-amber-600 border border-amber-200'
                  tileContent = String(n)
                }

                return (
                  <div key={date} className="flex flex-col items-center gap-1 w-10">
                    <div
                      title={
                        !hasActivity
                          ? `${formatDate(date)}: No log`
                          : `${formatDate(date)}: ${countAllRequirements(log, challengeType)}/${totalReqs}${complete ? ' — complete' : ''}`
                      }
                      className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold ${tileClass} ${
                        isToday ? (isBusiness ? 'ring-2 ring-indigo-400 ring-offset-1' : 'ring-2 ring-teal-400 ring-offset-1') : ''
                      }`}
                    >
                      {tileContent}
                    </div>
                    <span className="text-xs text-gray-400 leading-none">{month}</span>
                    <span className="text-xs font-medium text-gray-500 leading-none">{day}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
