'use client'

import type { DailyLog } from '@/types'
import { isLogComplete, countMetrics, formatDate, getDatesBetween } from '@/lib/utils'

interface Props {
  logs: DailyLog[]
  startDate: string
  userId: string
  userName: string
  userPicUrl?: string | null
}

export default function ContributionGarden({ logs, startDate, userName, userPicUrl }: Props) {
  const today = new Date().toLocaleDateString('en-CA')
  const logMap = new Map(logs.map(l => [l.log_date, l]))
  const initials = userName.charAt(0)

  const challengeDates = today >= startDate ? getDatesBetween(startDate, today) : []

  if (challengeDates.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-sm font-semibold text-gray-700">{userName}'s Activity</h3>
        </div>
        <p className="text-sm text-gray-400">Challenge begins {formatDate(startDate)}</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-700">{userName}'s Activity</h3>
        <div className="flex items-center gap-3">
          {[
            { label: 'Complete', color: 'ring-teal-500' },
            { label: 'Partial', color: 'ring-amber-400' },
            { label: 'Missed', color: 'ring-gray-200' },
          ].map(item => (
            <span key={item.label} className="flex items-center gap-1 text-xs text-gray-400">
              <span className={`inline-block w-3 h-3 rounded-full ring-2 ${item.color}`} />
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

          let ringClass: string
          if (!log) {
            ringClass = 'ring-2 ring-gray-200'
          } else if (complete) {
            ringClass = 'ring-[3px] ring-teal-500'
          } else if (metrics >= 3) {
            ringClass = 'ring-2 ring-teal-300'
          } else {
            ringClass = 'ring-2 ring-amber-400'
          }

          const day = new Date(date + 'T00:00:00').getDate()

          return (
            <div
              key={date}
              className="flex flex-col items-center gap-0.5"
              title={log
                ? `${formatDate(date)}: ${metrics}/5 metrics${complete ? ' ✓' : ''}`
                : `${formatDate(date)}: Not logged`}
            >
              <div className={`relative w-9 h-9 rounded-full ${ringClass} overflow-hidden shrink-0`}>
                {userPicUrl ? (
                  <img src={userPicUrl} alt={userName} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-teal-100 flex items-center justify-center text-xs font-bold text-teal-700">
                    {initials}
                  </div>
                )}
                {complete && (
                  <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-teal-500 rounded-full flex items-center justify-center">
                    <span className="text-white text-[8px] leading-none font-bold">✓</span>
                  </div>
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
