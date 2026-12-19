'use client'

import type { DailyLog, ChallengeType } from '@/types'
import { isLogComplete, countMetrics, formatDate, getDatesBetween, hasLoggedActivity } from '@/lib/utils'

interface Props {
  logs: DailyLog[]
  startDate: string
  userId: string
  userName: string
  userPicUrl?: string | null
  challengeType?: ChallengeType
}

export default function ContributionGarden({ logs, startDate, userName, userPicUrl, challengeType = 'life' }: Props) {
  const isBusiness = challengeType === 'business'
  const today = new Date().toLocaleDateString('en-CA')
  const logMap = new Map(
    logs.filter(l => hasLoggedActivity(l)).map(l => [l.log_date, l])
  )
  const initials = userName.charAt(0)

  const challengeDates = today >= startDate ? getDatesBetween(startDate, today) : []

  if (challengeDates.length === 0) {
    return (
      <div className="bg-gray-900 rounded-2xl border border-gray-800 p-4">
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-sm font-semibold text-gray-300">{userName}&apos;s Activity</h3>
        </div>
        <p className="text-sm text-gray-500">Challenge begins {formatDate(startDate)}</p>
      </div>
    )
  }

  const completeColor = isBusiness ? 'bg-indigo-600' : 'bg-teal-500'

  return (
    <div className="bg-gray-900 rounded-2xl border border-gray-800 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-300">{userName}&apos;s Activity</h3>
        <div className="flex items-center gap-3">
          {[
            { label: 'Complete', color: isBusiness ? 'bg-indigo-600' : 'bg-teal-500' },
            { label: 'Partial', color: 'bg-amber-500' },
            { label: 'No log', color: 'bg-gray-700' },
          ].map(item => (
            <span key={item.label} className="flex items-center gap-1 text-xs text-gray-500">
              <span className={`inline-block w-3 h-3 rounded-full ${item.color}`} />
              {item.label}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {challengeDates.map(date => {
          const log = logMap.get(date) ?? null
          const complete = isLogComplete(log, challengeType)
          const metrics = countMetrics(log, challengeType)

          let cellClass: string
          if (!log) {
            cellClass = 'bg-gray-800 text-gray-600 border border-gray-700'
          } else if (complete) {
            cellClass = isBusiness ? 'bg-indigo-600 text-white' : 'bg-teal-600 text-white'
          } else if (metrics >= 3) {
            cellClass = isBusiness ? 'bg-indigo-900/60 text-indigo-300' : 'bg-teal-900/60 text-teal-300'
          } else if (metrics >= 1) {
            cellClass = 'bg-amber-900/50 text-amber-400'
          } else {
            cellClass = 'bg-amber-900/30 text-amber-600'
          }

          const day = new Date(date + 'T00:00:00').getDate()

          return (
            <div
              key={date}
              className="flex flex-col items-center gap-0.5"
              title={log
                ? `${formatDate(date)}: ${metrics}/${isBusiness ? 1 : 5}${complete ? ' — day complete' : ''}`
                : `${formatDate(date)}: Not logged`}
            >
              <div
                className={`relative w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${cellClass}`}
              >
                {!log ? (
                  <span className="text-[10px]">—</span>
                ) : complete ? (
                  <span>✓</span>
                ) : metrics > 0 ? (
                  <span>{metrics}</span>
                ) : (
                  <span className="text-[10px]">·</span>
                )}
                {complete && log && userPicUrl && (
                  <img
                    src={userPicUrl}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover rounded-lg opacity-25"
                    aria-hidden="true"
                  />
                )}
              </div>
              <span className="text-[10px] text-gray-400 leading-none">{day}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
