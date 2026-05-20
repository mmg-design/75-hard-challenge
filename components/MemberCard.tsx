'use client'

import Link from 'next/link'
import type { MemberWithStats, DailyLog } from '@/types'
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
  normalizeLogDate,
  TOTAL_REQUIREMENTS,
  WATER_GOAL_OZ,
  READING_GOAL_PAGES,
} from '@/lib/utils'

interface Props {
  member: MemberWithStats
  rank: number
  recentLogs: DailyLog[]
  startDate: string
}

const METRICS = [
  {
    key: 'diet',
    label: 'Diet',
    icon: '🥗',
    done: (l: DailyLog) => l.diet_complete,
    value: () => '',
  },
  {
    key: 'outdoor',
    label: 'Outdoor',
    icon: '🏃',
    done: (l: DailyLog) => l.outdoor_workout_complete,
    value: () => '',
  },
  {
    key: 'indoor',
    label: 'Indoor',
    icon: '🏋️',
    done: (l: DailyLog) => l.indoor_workout_complete,
    value: () => '',
  },
  {
    key: 'water',
    label: 'Water',
    icon: '💧',
    done: (l: DailyLog) => l.water_oz >= WATER_GOAL_OZ,
    value: (l: DailyLog) => `${l.water_oz} oz`,
  },
  {
    key: 'reading',
    label: 'Reading',
    icon: '📖',
    done: (l: DailyLog) => l.pages_read >= READING_GOAL_PAGES,
    value: (l: DailyLog) => `${l.pages_read} pgs`,
  },
  {
    key: 'photo',
    label: 'Photo',
    icon: '📸',
    done: (l: DailyLog) => hasProgressPicture(l),
    value: () => '',
  },
]

export default function MemberCard({ member, rank, recentLogs, startDate }: Props) {
  const streak = member.streak
  const todayLog = member.today_log
  const memberToday = getTodayDate(member.timezone)
  const memberYesterday = getYesterdayDate(member.timezone)
  const totalCompleted = streak?.total_days_completed ?? 0
  const currentStreak = streak?.current_streak ?? 0
  const requirementsToday = countAllRequirements(todayLog)
  const todayHasActivity = hasLoggedActivity(todayLog)
  const todayComplete = isLogComplete(todayLog)
  const progressPct = Math.round((totalCompleted / 75) * 100)

  const logByDate = new Map(
    recentLogs
      .map(l => ({ ...l, log_date: normalizeLogDate(l.log_date) }))
      .filter(l => hasLoggedActivity(l))
      .map(l => [l.log_date, l])
  )

  const yesterdayLog =
    logByDate.get(memberYesterday) ??
    (member.yesterday_log
      ? { ...member.yesterday_log, log_date: normalizeLogDate(member.yesterday_log.log_date) }
      : null)

  const missedYesterday =
    memberYesterday >= startDate &&
    memberYesterday < memberToday &&
    !hasLoggedActivity(yesterdayLog)

  const historyDates = getRecentChallengeDates(startDate, memberToday)

  return (
    <div className={`bg-white rounded-2xl border transition-all duration-200 ${
      todayComplete && !missedYesterday ? 'border-teal-200 shadow-sm' : 'border-gray-200'
    }`}>

      <div className="p-4 pb-3">
        <div className="flex items-center gap-3">
          <div className={`text-xs font-bold w-5 text-center shrink-0 ${rank <= 3 ? 'text-teal-600' : 'text-gray-400'}`}>
            #{rank}
          </div>

          <Link href={`/profile/${member.id}`} className="relative shrink-0">
            {member.profile_picture_url ? (
              <img
                src={member.profile_picture_url}
                alt={member.first_name}
                className="w-11 h-11 rounded-full object-cover border-2 border-gray-100 hover:opacity-90 transition-opacity"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-teal-100 flex items-center justify-center text-base font-bold text-teal-700">
                {member.first_name[0]}
              </div>
            )}
            {todayComplete && (
              <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-teal-500 rounded-full flex items-center justify-center">
                <span className="text-white text-xs leading-none">✓</span>
              </div>
            )}
          </Link>

          <div className="flex-1 min-w-0">
            <Link href={`/profile/${member.id}`} className="hover:underline">
              <p className="font-semibold text-gray-900 text-sm truncate">
                {member.first_name} {member.last_name}
              </p>
            </Link>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="text-sm font-bold text-orange-500">🔥 {currentStreak}</span>
              <span className="text-xs text-gray-400">streak</span>
              {missedYesterday && (
                <span className="text-xs font-semibold text-red-600 bg-red-50 rounded-full px-2 py-0.5">
                  Missed {formatDate(memberYesterday)}
                </span>
              )}
            </div>
          </div>

          <Link
            href={`/profile/${member.id}`}
            className="shrink-0 bg-gray-900 hover:bg-black text-white text-xs font-semibold rounded-lg px-3 py-1.5 transition-colors"
          >
            View Progress →
          </Link>
        </div>

        <div className="mt-3 ml-8">
          <div className="flex justify-between text-xs text-gray-400 mb-1">
            <span>{totalCompleted}/75 days complete</span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-teal-500 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </div>

      <div className="px-4 pb-3">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
            Today · {formatDate(memberToday)}
          </span>
          {todayHasActivity ? (
            <span className={`text-xs font-semibold rounded-full px-2 py-0.5 ${
              todayComplete
                ? 'bg-teal-100 text-teal-700'
                : 'bg-amber-50 text-amber-600'
            }`}>
              {todayComplete ? '✅ Day complete' : `${requirementsToday}/${TOTAL_REQUIREMENTS}`}
            </span>
          ) : (
            <span className="text-xs text-gray-400">Not logged yet</span>
          )}
        </div>

        <div className="grid grid-cols-6 gap-1">
          {METRICS.map(m => {
            const done = todayHasActivity && todayLog ? m.done(todayLog) : null
            const val = todayHasActivity && todayLog ? m.value(todayLog) : ''
            return (
              <div
                key={m.key}
                className={`flex flex-col items-center rounded-lg py-1.5 px-0.5 text-center ${
                  done === null
                    ? 'bg-gray-50'
                    : done
                    ? 'bg-teal-50'
                    : 'bg-red-50'
                }`}
              >
                <span className="text-base leading-none">{m.icon}</span>
                <span className={`text-xs font-semibold mt-0.5 ${
                  done === null ? 'text-gray-300' : done ? 'text-teal-600' : 'text-red-400'
                }`}>
                  {done === null ? '—' : done ? '✓' : '✗'}
                </span>
                {val ? (
                  <span className="text-xs text-gray-500 leading-tight mt-0.5">{val}</span>
                ) : (
                  <span className="text-xs text-gray-400 leading-tight mt-0.5 truncate w-full">{m.label}</span>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="border-t border-gray-100 px-4 pb-4 pt-3">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Recent days</p>
        {memberToday < startDate ? (
          <p className="text-xs text-gray-400">Challenge has not started yet</p>
        ) : historyDates.length === 0 ? (
          <p className="text-xs text-gray-400">No days yet</p>
        ) : (
          <div className="overflow-x-auto overflow-y-visible py-2 -mx-1 px-2">
            <div className="flex gap-2 min-w-max">
              {historyDates.map(date => {
                const log = logByDate.get(date) ?? null
                const hasActivity = hasLoggedActivity(log)
                const complete = isLogComplete(log)
                const n = countMetrics(log)
                const [month, day] = formatDate(date).split(' ')
                const isToday = date === memberToday
                const isPast = date < memberToday

                let tileClass: string
                let tileContent: string

                if (!hasActivity) {
                  if (isToday) {
                    tileClass = 'bg-gray-100 text-gray-400 border border-dashed border-gray-300'
                    tileContent = '—'
                  } else if (isPast) {
                    tileClass = 'bg-red-100 text-red-500 border border-red-200'
                    tileContent = '✗'
                  } else {
                    tileClass = 'bg-gray-50 text-gray-300 border border-gray-100'
                    tileContent = '·'
                  }
                } else if (complete) {
                  tileClass = 'bg-teal-500 text-white'
                  tileContent = '✓'
                } else if (n >= 3) {
                  tileClass = 'bg-teal-200 text-teal-800'
                  tileContent = String(n)
                } else {
                  tileClass = 'bg-amber-200 text-amber-800'
                  tileContent = String(n)
                }

                return (
                  <div key={date} className="flex flex-col items-center gap-1 w-10 shrink-0 py-1">
                    <div
                      title={
                        !hasActivity
                          ? isToday
                            ? `${formatDate(date)}: Not logged yet today`
                            : `${formatDate(date)}: No log — day missed`
                          : `${formatDate(date)}: ${countAllRequirements(log)}/${TOTAL_REQUIREMENTS}${complete ? ' — complete' : ''}`
                      }
                      className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold ${tileClass} ${
                        isToday ? 'shadow-[0_0_0_2px_#0d9488]' : ''
                      }`}
                    >
                      {tileContent}
                    </div>
                    <span className="text-xs text-gray-400 leading-none">{month}</span>
                    <span className="text-xs font-medium text-gray-600 leading-none">{day}</span>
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
