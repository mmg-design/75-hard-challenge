'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Salad, Footprints, Droplets, BookOpen, Camera } from 'lucide-react'
import type { DailyLog, ChallengeType } from '@/types'
import { OUTREACH_GOAL, OUTREACH_TYPES } from '@/lib/utils'
import { countMetrics, formatDate, isLogComplete, hasLoggedActivity } from '@/lib/utils'

interface Props {
  logs: DailyLog[]
  startDate: string
  /** Pass true when this calendar belongs to the currently logged-in user so they can tap days to log/edit */
  allowEdit?: boolean
  challengeType?: ChallengeType
}

const METRICS = [
  { Icon: Salad,      label: 'Diet',    done: (l: DailyLog) => l.diet_complete },
  { Icon: Footprints, label: 'Workout', done: (l: DailyLog) => l.outdoor_workout_complete },
  { Icon: Droplets,   label: 'Water',   done: (l: DailyLog) => l.water_oz >= 64,   detail: (l: DailyLog) => `${l.water_oz} oz` },
  { Icon: BookOpen,   label: 'Reading', done: (l: DailyLog) => l.pages_read >= 10, detail: (l: DailyLog) => `${l.pages_read} pg` },
  { Icon: Camera,     label: 'Photo',   done: (l: DailyLog) => !!l.progress_picture_url?.trim() },
]

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function getMonthGrid(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: (Date | null)[] = []
  for (let i = 0; i < firstDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d))
  return cells
}

function toDateStr(d: Date): string {
  return d.toLocaleDateString('en-CA')
}

export default function ProfileCalendar({ logs, startDate, allowEdit = false, challengeType = 'life' }: Props) {
  const isBusiness = challengeType === 'business'
  const router = useRouter()
  const today = new Date()
  const todayStr = toDateStr(today)

  const [month, setMonth] = useState(() => {
    const t = new Date()
    return new Date(t.getFullYear(), t.getMonth(), 1)
  })
  const [selected, setSelected] = useState<string | null>(null)

  const logMap = new Map(logs.map(l => [l.log_date, l]))

  const year = month.getFullYear()
  const monthIdx = month.getMonth()
  const cells = getMonthGrid(year, monthIdx)

  const monthLabel = month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  function prevMonth() {
    setSelected(null)
    setMonth(new Date(year, monthIdx - 1, 1))
  }
  function nextMonth() {
    setSelected(null)
    setMonth(new Date(year, monthIdx + 1, 1))
  }

  function handleDayClick(dateStr: string, isFuture: boolean, isBeforeStart: boolean, hasLog: boolean) {
    if (isFuture || isBeforeStart) return
    // Own calendar: any valid past day opens the log form
    if (allowEdit) {
      router.push(`/log-progress?date=${dateStr}&track=${challengeType}`)
      return
    }
    // Other member's calendar: only days with a log show the detail panel
    if (!hasLog) return
    setSelected(prev => (prev === dateStr ? null : dateStr))
  }

  const selectedLog = selected ? logMap.get(selected) ?? null : null

  return (
    <div className="glass rounded-3xl overflow-hidden">
      {/* Month nav */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-black/[0.06]">
        <div>
          <h3 className="font-semibold text-gray-900">Calendar</h3>
          {allowEdit && (
            <p className="text-xs text-gray-400 mt-0.5">Tap any day to log or edit</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={prevMonth}
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-500 transition-colors"
          >
            ‹
          </button>
          <span className="text-sm font-medium text-gray-700 w-36 text-center">{monthLabel}</span>
          <button
            onClick={nextMonth}
            disabled={month >= new Date(today.getFullYear(), today.getMonth(), 1)}
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-500 transition-colors disabled:opacity-30"
          >
            ›
          </button>
        </div>
      </div>

      <div className="p-4">
        {/* Day-of-week headers */}
        <div className="grid grid-cols-7 mb-1">
          {DAYS.map(d => (
            <div key={d} className="text-center text-xs text-gray-400 font-medium py-1">{d}</div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 gap-1">
          {cells.map((date, i) => {
            if (!date) return <div key={`empty-${i}`} />

            const dateStr = toDateStr(date)
            const log = logMap.get(dateStr) ?? null
            const isToday = dateStr === todayStr
            const isFuture = dateStr > todayStr
            const isBeforeStart = dateStr < startDate
            const isSelected = selected === dateStr
            const n = countMetrics(log, challengeType)
            const complete = isLogComplete(log, challengeType)
            const hasActivity = hasLoggedActivity(log)

            // Clickable: own calendar = any valid past day; other's = only logged days
            const clickable = !isFuture && !isBeforeStart && (allowEdit || hasActivity)

            let bg = 'glass-inset'
            let text = 'text-gray-300'

            if (!isFuture && !isBeforeStart) {
              if (!hasActivity) {
                // Own calendar: empty days are tappable (pencil hint)
                bg = allowEdit ? 'glass-inset hover:bg-teal-50' : 'glass-inset'
                text = allowEdit ? 'text-gray-400' : 'text-gray-400'
              } else if (complete) {
                bg = isBusiness ? (isSelected ? 'bg-indigo-600' : 'bg-indigo-500') : (isSelected ? 'bg-teal-600' : 'bg-teal-500')
                text = 'text-white'
              } else if (isBusiness ? (log?.outreach_count ?? 0) >= OUTREACH_GOAL / 2 : n >= 3) {
                bg = isBusiness ? (isSelected ? 'bg-indigo-200' : 'bg-indigo-100') : (isSelected ? 'bg-teal-200' : 'bg-teal-100')
                text = isBusiness ? 'text-indigo-700' : (isSelected ? 'text-teal-900' : 'text-teal-700')
              } else if (n >= 1) {
                bg = isSelected ? 'bg-amber-200' : 'bg-amber-100'
                text = isSelected ? 'text-amber-900' : 'text-amber-700'
              } else {
                bg = 'glass-inset'
                text = 'text-gray-400'
              }
            }

            const photo = log?.progress_picture_url ?? null

            return (
              <button
                key={dateStr}
                onClick={() => handleDayClick(dateStr, isFuture, isBeforeStart, hasActivity)}
                disabled={!clickable}
                className={`
                  relative aspect-square rounded-xl flex flex-col items-center justify-center overflow-hidden
                  ${bg} ${text} text-xs font-semibold
                  ${isToday ? 'ring-2 ring-teal-500 ring-offset-1' : ''}
                  ${isSelected ? 'ring-2 ring-offset-1 ring-teal-700' : ''}
                  ${clickable ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}
                  transition-all
                `}
              >
                {photo && (
                  <img
                    src={photo}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover opacity-30"
                    aria-hidden="true"
                  />
                )}
                <span className="relative leading-none">{date.getDate()}</span>
                {hasActivity && (
                  <span className="relative text-[8px] leading-none mt-0.5 opacity-70">
                    {complete ? '✓' : isBusiness ? `${log?.outreach_count ?? 0}` : `${n}/5`}
                  </span>
                )}
                {allowEdit && !hasActivity && !isFuture && !isBeforeStart && (
                  <span className="relative text-[8px] leading-none mt-0.5 opacity-30">+</span>
                )}
              </button>
            )
          })}
        </div>

        {/* Legend */}
        <div className="flex gap-3 mt-3 justify-end">
          {[
            { color: isBusiness ? 'bg-indigo-500' : 'bg-teal-500', label: 'Complete' },
            { color: isBusiness ? 'bg-indigo-100' : 'bg-teal-100', label: 'Partial' },
            { color: 'bg-amber-100', label: 'Incomplete' },
          ].map(item => (
            <span key={item.label} className="flex items-center gap-1 text-xs text-gray-400">
              <span className={`w-2.5 h-2.5 rounded-sm ${item.color}`} />
              {item.label}
            </span>
          ))}
        </div>
      </div>

      {/* Selected day detail — only shown on other members' calendars */}
      {selected && selectedLog && (
        <div className="border-t border-black/[0.06] px-5 py-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-semibold text-gray-900 text-sm">{formatDate(selected)}</p>
            <button
              onClick={() => setSelected(null)}
              className="text-gray-400 hover:text-gray-600 text-lg leading-none"
            >
              ×
            </button>
          </div>

          {isBusiness ? (
            <div className="space-y-2">
              <p className="text-sm text-gray-700">
                <span className="font-semibold tabular-nums">{selectedLog.outreach_count}</span> / {OUTREACH_GOAL} outreach points
              </p>
              <div className="flex flex-wrap gap-2">
                {OUTREACH_TYPES.filter(t => (selectedLog.outreach_details?.[t.key] ?? 0) > 0).map(t => (
                  <span key={t.key} className="text-xs rounded-full bg-indigo-50 text-indigo-700 px-2.5 py-1 tabular-nums">
                    {t.label} · {selectedLog.outreach_details[t.key]}
                  </span>
                ))}
                {Object.keys(selectedLog.outreach_details ?? {}).length === 0 && (
                  <span className="text-xs text-gray-400">No per-type breakdown saved for this day</span>
                )}
              </div>
            </div>
          ) : (
          <div className="grid grid-cols-5 gap-2">
            {METRICS.map(m => {
              const done = m.done(selectedLog)
              return (
                <div
                  key={m.label}
                  className={`flex flex-col items-center rounded-xl py-2 px-1 ${done ? 'bg-teal-50' : 'bg-red-50'}`}
                >
                  <m.Icon className={`w-4 h-4 ${done ? 'text-teal-500' : 'text-red-400'}`} />
                  <span className={`text-xs font-semibold mt-1 ${done ? 'text-teal-600' : 'text-red-400'}`}>
                    {done ? '✓' : '✗'}
                  </span>
                  {'detail' in m && m.detail && (
                    <span className={`text-[10px] mt-0.5 ${done ? 'text-teal-500' : 'text-red-300'}`}>
                      {m.detail(selectedLog)}
                    </span>
                  )}
                  <span className="text-[10px] text-gray-400 mt-0.5 text-center leading-tight">{m.label}</span>
                </div>
              )
            })}
          </div>
          )}

          {selectedLog.progress_picture_url && (
            <a
              href={selectedLog.progress_picture_url}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              <img
                src={selectedLog.progress_picture_url}
                alt={`Progress photo ${formatDate(selected)}`}
                className="w-full max-h-64 object-cover rounded-xl hover:opacity-90 transition-opacity"
                style={{ objectPosition: 'top' }}
              />
              <p className="text-xs text-gray-400 mt-1 text-center">Tap to open full size</p>
            </a>
          )}
        </div>
      )}
    </div>
  )
}
