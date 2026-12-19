'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { getDailyLog, getProfile } from '@/lib/db'
import { getTodayDate, hasLoggedActivity } from '@/lib/utils'
import DailyLogForm from '@/components/DailyLogForm'
import NavBar from '@/components/NavBar'
import type { Profile, DailyLog, ChallengeType } from '@/types'

export default function LogProgressPage() {
  const searchParams = useSearchParams()
  const trackParam = searchParams.get('track')
  const challengeType: ChallengeType = trackParam === 'business' ? 'business' : 'life'

  const [profile, setProfile] = useState<Profile | null>(null)
  const [existingLog, setExistingLog] = useState<DailyLog | null>(null)
  const [today, setToday] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/login'; return }

      const p = await getProfile(user.id)
      if (!p) { window.location.href = '/my-profile'; return }

      const todayStr = getTodayDate(p.timezone)
      const log = await getDailyLog(user.id, todayStr)

      setProfile(p)
      setToday(todayStr)
      setExistingLog(log)
      setLoading(false)
    }
    load()
  }, [])

  if (loading || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--color-bg)' }}>
        <div className="text-gray-400 text-sm">Loading…</div>
      </div>
    )
  }

  const isBusiness = challengeType === 'business'

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-bg)' }}>
      <NavBar profile={profile} />
      <main className="max-w-lg mx-auto px-4 py-6">
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-xs font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full ${
              isBusiness ? 'bg-indigo-100 text-indigo-700' : 'bg-teal-100 text-teal-700'
            }`}>
              {isBusiness ? 'Business Track' : 'Life Track'}
            </span>
          </div>
          <h1 className="text-2xl text-gray-900" style={{ fontFamily: 'var(--font-headline)' }}>Daily Log</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          {existingLog && hasLoggedActivity(existingLog) && (
            <div className="mt-2 text-xs bg-amber-50 border border-amber-200 text-amber-700 rounded-lg px-3 py-1.5 inline-block">
              You already have progress saved for today — updating your entry
            </div>
          )}
        </div>
        <DailyLogForm
          userId={profile.id}
          today={today}
          existingLog={existingLog}
          dietGuidelines={profile.diet_guidelines}
          challengeType={challengeType}
          onSuccess={() => { window.location.href = '/' }}
        />
      </main>
    </div>
  )
}
