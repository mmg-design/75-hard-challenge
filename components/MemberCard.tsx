'use client'

import Link from 'next/link'
import type { MemberWithStats, DailyLog } from '@/types'
import { isLogComplete, countMetrics, formatDate, CHALLENGE_START } from '@/lib/utils'

interface Props {
  member: MemberWithStats
  rank: number
  recentLogs: DailyLog[]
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
    done: (l: DailyLog) => l.water_oz >= 64,
    value: (l: DailyLog) => `${l.water_oz} oz`,
  },
  {
    key: 'reading',
    label: 'Reading',
    icon: '📖',
    done: (l: DailyLog) => l.pages_read >= 10,
    value: (l: DailyLog) => `${l.pages_read} pgs`,
  },
]

export default function MemberCard({ member, rank, recentLogs }: Props) {
  const streak = member.streak
  const todayLog = member.today_log
  const yesterdayLog = member.yesterday_log
  const totalCompleted = streak?.total_days_completed ?? 0
  const currentStreak = streak?.current_streak ?? 0
  const metricsToday = countMetrics(todayLog)
  const todayComplete = metricsToday === 5
  const progressPct = Math.round((totalCompleted / 75) * 100)

  return (
    <div className={`bg-white rounded-2xl border transition-all duration-200 overflow-hidden ${
      todayComplete ? 'border-teal-200 shadow-sm' : 'border-gray-200'
    }`}>

      {/* ── Card header: avatar / name / streak ── */}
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
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-sm font-bold text-orange-500">🔥 {currentStreak}</span>
              <span className="text-xs text-gray-400">streak</span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-0.5 shrink-0" title="Yesterday's log">
            <div className={`w-5 h-5 rounded text-xs flex items-center justify-center ${
              countMetrics(yesterdayLog) === 5 ? 'bg-teal-500 text-white' : 'bg-gray-100 text-gray-300'
            }`}>
              {countMetrics(yesterdayLog) === 5 ? '✓' : '—'}
            </div>
            <span className="text-xs text-gray-400">prev</span>
          </div>
        </div>

        {/* Overall progress bar */}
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

      {/* ── TODAY metrics row (always visible) ── */}
      <div className="px-4 pb-3">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Today</span>
          {todayLog ? (
            <span className={`text-xs font-semibold rounded-full px-2 py-0.5 ${
              todayComplete
                ? 'bg-teal-100 text-teal-700'
                : 'bg-amber-50 text-amber-600'
            }`}>
              {todayComplete ? '✅ All done' : `${metricsToday}/5 metrics`}
            </span>
          ) : (
            <span className="text-xs text-gray-400">Not logged yet</span>
          )}
        </div>

        <div className="grid grid-cols-5 gap-1">
          {METRICS.map(m => {
            const done = todayLog ? m.done(todayLog) : null
            const val = todayLog ? m.value(todayLog) : ''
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
                  <span className="text-xs text-gray-400 leading-tight mt-0.5">{m.label}</span>
                )}
              </div>
            )
          })}
        </div>

      </div>

      {/* ── History (always visible, horizontally scrollable) ── */}
      {(() => {
        const challengeLogs = recentLogs
          .filter(l => l.log_date >= CHALLENGE_START)
          .sort((a, b) => a.log_date.localeCompare(b.log_date))

        const today = new Date().toLocaleDateString('en-CA')
        const challengeStarted = today >= CHALLENGE_START

        return (
          <div className="border-t border-gray-100 px-4 pb-4 pt-3">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">History</p>
            {!challengeStarted ? (
              <p className="text-xs text-gray-400">Challenge starts May 16</p>
            ) : challengeLogs.length === 0 ? (
              <p className="text-xs text-gray-400">No logs yet</p>
            ) : (
              <div className="overflow-x-auto -mx-1 px-1">
                <div className="flex gap-2 pb-1 min-w-max">
                  {challengeLogs.map(log => {
                    const n = countMetrics(log)
                    const complete = isLogComplete(log)
                    const [month, day] = formatDate(log.log_date).split(' ')
                    return (
                      <div key={log.log_date} className="flex flex-col items-center gap-1 w-10">
                        <div
                          title={`${formatDate(log.log_date)}: ${n}/5 metrics`}
                          className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold ${
                            complete
                              ? 'bg-teal-500 text-white'
                              : n >= 3
                              ? 'bg-teal-200 text-teal-800'
                              : n >= 1
                              ? 'bg-amber-200 text-amber-800'
                              : 'bg-gray-100 text-gray-400'
                          }`}
                        >
                          {complete ? '✓' : n > 0 ? n : '—'}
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
        )
      })()}
    </div>
  )
}
