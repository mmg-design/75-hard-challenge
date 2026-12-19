'use client'

import Link from 'next/link'
import type { MemberWithStats, DailyLog, ChallengeType } from '@/types'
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
} from '@/lib/utils'

interface Props {
  member: MemberWithStats
  rank: number
  recentLogs: DailyLog[]
  startDate: string
  challengeType?: ChallengeType
}

const LIFE_METRICS = [
  { key: 'diet', label: 'Diet', icon: '🥗', done: (l: DailyLog) => l.diet_complete, value: () => '' },
  { key: 'outdoor', label: 'Workout', icon: '🏃', done: (l: DailyLog) => l.outdoor_workout_complete, value: () => '' },
  { key: 'water', label: 'Water', icon: '💧', done: (l: DailyLog) => l.water_oz >= WATER_GOAL_OZ, value: (l: DailyLog) => `${l.water_oz}oz` },
  { key: 'reading', label: 'Pages', icon: '📖', done: (l: DailyLog) => l.pages_read >= READING_GOAL_PAGES, value: (l: DailyLog) => `${l.pages_read}p` },
  { key: 'photo', label: 'Photo', icon: '📸', done: (l: DailyLog) => hasProgressPicture(l), value: () => '' },
]

export default function MemberCard({ member, rank, recentLogs, startDate, challengeType = 'life' }: Props) {
  const isBusiness = challengeType === 'business'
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

  const accent = isBusiness ? 'indigo' : 'teal'

  return (
    <div className={`bg-gray-900 rounded-2xl border transition-all duration-200 overflow-hidden ${
      todayComplete && !missedYesterday
        ? isBusiness ? 'border-indigo-700 shadow-sm shadow-indigo-900/30' : 'border-teal-700 shadow-sm shadow-teal-900/30'
        : 'border-gray-800'
    }`}>

      <div className="p-4 pb-3">
        <div className="flex items-center gap-3">
          <div className={`text-xs font-bold w-5 text-center shrink-0 ${rank <= 3 ? (isBusiness ? 'text-indigo-400' : 'text-teal-400') : 'text-gray-500'}`}>
            #{rank}
          </div>

          <Link href={`/profile/${member.id}`} className="relative shrink-0">
            {member.profile_picture_url ? (
              <img
                src={member.profile_picture_url}
                alt={member.first_name}
                className="w-11 h-11 rounded-full object-cover border-2 border-gray-700 hover:opacity-90 transition-opacity"
              />
            ) : (
              <div className={`w-11 h-11 rounded-full flex items-center justify-center text-base font-bold ${
                isBusiness ? 'bg-indigo-900 text-indigo-300' : 'bg-teal-900 text-teal-300'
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
              <p className="font-semibold text-white text-sm truncate">
                {member.first_name} {member.last_name}
              </p>
            </Link>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="text-sm font-bold text-orange-400">🔥 {currentStreak}</span>
              <span className="text-xs text-gray-500">streak</span>
              {missedYesterday && (
                <span className="text-xs font-semibold text-red-400 bg-red-900/30 rounded-full px-2 py-0.5">
                  Missed {formatDate(memberYesterday)}
                </span>
              )}
            </div>
          </div>

          <Link
            href={`/profile/${member.id}`}
            className="shrink-0 bg-gray-800 hover:bg-gray-700 text-white text-xs font-semibold rounded-lg px-3 py-1.5 transition-colors"
          >
            View →
          </Link>
        </div>

        <div className="mt-3 ml-8">
          <div className="flex justify-between text-xs text-gray-500 mb-1">
            <span>{totalCompleted}/75 days complete</span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all ${isBusiness ? 'bg-indigo-500' : 'bg-teal-500'}`} style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </div>

      {/* Today's metrics */}
      <div className="px-4 pb-3">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
            Today · {formatDate(memberToday)}
          </span>
          {todayHasActivity ? (
            <span className={`text-xs font-semibold rounded-full px-2 py-0.5 ${
              todayComplete
                ? isBusiness ? 'bg-indigo-900/50 text-indigo-300' : 'bg-teal-900/50 text-teal-300'
                : 'bg-amber-900/30 text-amber-400'
            }`}>
              {todayComplete ? '✅ Day complete' : `${requirementsToday}/${totalReqs}`}
            </span>
          ) : (
            <span className="text-xs text-gray-600">Not logged yet</span>
          )}
        </div>

        {isBusiness ? (
          /* Business track: show outreach count */
          <div className="bg-gray-800 rounded-lg p-3 flex items-center gap-3">
            <span className="text-2xl">📞</span>
            <div className="flex-1">
              <p className="text-xs text-gray-500">Outreaches today</p>
              {todayHasActivity && todayLog ? (
                <>
                  <p className={`text-lg font-bold ${todayLog.outreach_count >= OUTREACH_GOAL ? 'text-indigo-400' : 'text-white'}`}>
                    {todayLog.outreach_count} / {OUTREACH_GOAL}
                  </p>
                  <div className="h-1 bg-gray-700 rounded-full mt-1 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${todayLog.outreach_count >= OUTREACH_GOAL ? 'bg-indigo-500' : 'bg-indigo-700'}`}
                      style={{ width: `${Math.min(100, (todayLog.outreach_count / OUTREACH_GOAL) * 100)}%` }}
                    />
                  </div>
                </>
              ) : (
                <p className="text-sm text-gray-600">—</p>
              )}
            </div>
          </div>
        ) : (
          /* Life track: 5 metric tiles */
          <div className="grid grid-cols-5 gap-1">
            {LIFE_METRICS.map(m => {
              const done = todayHasActivity && todayLog ? m.done(todayLog) : null
              const val = todayHasActivity && todayLog ? m.value(todayLog) : ''
              return (
                <div
                  key={m.key}
                  className={`flex flex-col items-center rounded-lg py-1.5 px-0.5 text-center ${
                    done === null ? 'bg-gray-800' : done ? 'bg-teal-900/50' : 'bg-red-900/30'
                  }`}
                >
                  <span className="text-base leading-none">{m.icon}</span>
                  <span className={`text-xs font-semibold mt-0.5 ${
                    done === null ? 'text-gray-600' : done ? 'text-teal-400' : 'text-red-400'
                  }`}>
                    {done === null ? '—' : done ? '✓' : '✗'}
                  </span>
                  {val ? (
                    <span className="text-xs text-gray-500 leading-tight mt-0.5">{val}</span>
                  ) : (
                    <span className="text-xs text-gray-500 leading-tight mt-0.5 truncate w-full">{m.label}</span>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Recent days history */}
      <div className="border-t border-gray-800 px-4 pb-4 pt-3">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Recent days</p>
        {memberToday < startDate ? (
          <p className="text-xs text-gray-600">Challenge has not started yet</p>
        ) : historyDates.length === 0 ? (
          <p className="text-xs text-gray-600">No days yet</p>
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
                  tileClass = 'bg-gray-800 text-gray-600 border border-gray-700'
                  tileContent = '—'
                } else if (complete) {
                  tileClass = isBusiness ? 'bg-indigo-600 text-white' : 'bg-teal-600 text-white'
                  tileContent = '✓'
                } else if (n >= 3) {
                  tileClass = isBusiness ? 'bg-indigo-900/60 text-indigo-300' : 'bg-teal-900/60 text-teal-300'
                  tileContent = String(n)
                } else {
                  tileClass = 'bg-amber-900/40 text-amber-400'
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
                        isToday ? (isBusiness ? 'ring-2 ring-indigo-500 ring-offset-1 ring-offset-gray-900' : 'ring-2 ring-teal-500 ring-offset-1 ring-offset-gray-900') : ''
                      }`}
                    >
                      {tileContent}
                    </div>
                    <span className="text-xs text-gray-600 leading-none">{month}</span>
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
