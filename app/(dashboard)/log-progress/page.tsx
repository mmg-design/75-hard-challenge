'use client'

import { useEffect, useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { getDailyLog, getProfile } from '@/lib/db'
import { getTodayDate, hasLoggedActivity, formatDate } from '@/lib/utils'
import DailyLogForm from '@/components/DailyLogForm'
import NavBar from '@/components/NavBar'
import type { Profile, DailyLog } from '@/types'

function LogProgressInner() {
  const searchParams = useSearchParams()
  const dateParam = searchParams.get('date') // e.g. '2026-05-21'

  const [profile, setProfile] = useState<Profile | null>(null)
  const [existingLog, setExistingLog] = useState<DailyLog | null>(null)
  const [logDate, setLogDate] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/login'; return }

      const p = await getProfile(user.id)
      if (!p) { window.location.href = '/my-profile'; return }

      const todayStr = getTodayDate(p.timezone)
      // Accept a past date param; reject future dates
      const targetDate = dateParam && dateParam <= todayStr ? dateParam : todayStr
      const log = await getDailyLog(user.id, targetDate)

      setProfile(p)
      setLogDate(targetDate)
      setExistingLog(log)
      setLoading(false)
    }
    load()
  }, [dateParam])

  if (loading || !profile) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-400 text-sm">Loading…</div>
      </div>
    )
  }

  const isBackfill = logDate !== getTodayDate(profile.timezone)

  return (
    <div className="min-h-screen bg-gray-50">
      <NavBar profile={profile} />
      <main className="max-w-lg mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">
            {isBackfill ? 'Edit Past Day' : 'Daily Log'}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {isBackfill
              ? formatDate(logDate)
              : new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          {isBackfill && (
            <div className="mt-2 text-xs bg-blue-50 border border-blue-200 text-blue-700 rounded-lg px-3 py-1.5 inline-block">
              Logging progress for a past day
            </div>
          )}
          {!isBackfill && existingLog && hasLoggedActivity(existingLog) && (
            <div className="mt-2 text-xs bg-amber-50 border border-amber-200 text-amber-700 rounded-lg px-3 py-1.5 inline-block">
              You already have progress saved for today — updating your entry
            </div>
          )}
        </div>
        <DailyLogForm
          userId={profile.id}
          today={logDate}
          existingLog={existingLog}
          dietGuidelines={profile.diet_guidelines}
          onSuccess={() => { window.location.href = '/' }}
        />
      </main>
    </div>
  )
}

export default function LogProgressPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-400 text-sm">Loading…</div>
      </div>
    }>
      <LogProgressInner />
    </Suspense>
  )
}
