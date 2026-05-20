'use client'

import type { DailyLog } from '@/types'
import { isLogComplete, countMetrics, formatDate, getDatesBetween, hasLoggedActivity } from '@/lib/utils'

interface Props {
  logs: DailyLog[]
  startDate: string
  userId: string
  userName: string
  userPicUrl?: string | null
}

export default function ContributionGarden({ logs, startDate, userName, userPicUrl }: Props) {
  const today = new Date().toLocaleDateString('en-CA')
  const logMap = new Map(
    logs.filter(l => hasLoggedActivity(l)).map(l => [l.log_date, l])
  )
  const initials = userName.charAt(0)

  const challengeDates = today >= startDate ? getDatesBetween(startDate, today) : []

  if (challengeDates.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-sm font-semibold text-gray-700">{userName}&apos;s Activity</h3>
        </div>
        <p className="text-sm text-gray-400">Challenge begins {formatDate(startDate)}</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-700">{userName}&apos;s Activity</h3>
        <div className="flex items-center gap-3">
          {[
            { label: 'Complete', color: 'bg-teal-500' },
            { label: 'Partial', color: 'bg-amber-300' },
            { label: 'No log', color: 'bg-gray-200' },
          ].map(item => (
            <span key={item.label} className="flex items-center gap-1 text-xs text-gray-400">
              <span className={`inline-block w-3 h-3 rounded-full ${item.color}`} />
              {item.label}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {challengeDates.map(date => {
          const log = logMap.get(date) ?? null
          const complete = isLogComplete(log)
          const metrics = countMetrics(log)

          let cellClass: string
          if (!log) {
            cellClass = 'bg-gray-100 text-gray-300 border border-gray-200'
          } else if (complete) {
            cellClass = 'bg-teal-500 text-white'
          } else if (metrics >= 3) {
            cellClass = 'bg-teal-200 text-teal-800'
          } else if (metrics >= 1) {
            cellClass = 'bg-amber-200 text-amber-800'
          } else {
            cellClass = 'bg-amber-100 text-amber-700'
          }

          const day = new Date(date + 'T00:00:00').getDate()

          return (
            <div
              key={date}
              className="flex flex-col items-center gap-0.5"
              title={log
                ? `${formatDate(date)}: ${metrics}/5 metrics${complete ? ' — day complete' : ''}`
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
