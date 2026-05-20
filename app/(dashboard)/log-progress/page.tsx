'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { getDailyLog, getProfile } from '@/lib/db'
import { getTodayDate, hasLoggedActivity } from '@/lib/utils'
import DailyLogForm from '@/components/DailyLogForm'
import NavBar from '@/components/NavBar'
import type { Profile, DailyLog } from '@/types'

export default function LogProgressPage() {
  const router = useRouter()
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
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-400 text-sm">Loading…</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <NavBar profile={profile} />
      <main className="max-w-lg mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Daily Log</h1>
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
          onSuccess={() => { window.location.href = '/' }}
        />
      </main>
    </div>
  )
}
