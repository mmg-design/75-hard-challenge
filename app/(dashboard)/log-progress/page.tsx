'use client'

import { useEffect, useState, useRef } from 'react'
import { createClient } from '@/lib/supabase'
import { getDailyLog, getProfile } from '@/lib/db'
import { getTodayDate, hasLoggedActivity } from '@/lib/utils'
import DailyLogForm from '@/components/DailyLogForm'
import NavBar from '@/components/NavBar'
import type { Profile, DailyLog, ChallengeType } from '@/types'
import { Heart, Briefcase } from 'lucide-react'

export default function LogProgressPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [logs, setLogs] = useState<Record<ChallengeType, DailyLog | null>>({ life: null, business: null })
  const [today, setToday] = useState('')
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<ChallengeType>('life')
  const [animating, setAnimating] = useState(false)
  const prevTab = useRef<ChallengeType>('life')

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/login'; return }

      const p = await getProfile(user.id)
      if (!p) { window.location.href = '/my-profile'; return }

      const todayStr = getTodayDate(p.timezone)
      const [lifeLog, businessLog] = await Promise.all([
        getDailyLog(user.id, todayStr, 'life'),
        getDailyLog(user.id, todayStr, 'business'),
      ])

      setProfile(p)
      setToday(todayStr)
      setLogs({ life: lifeLog, business: businessLog })
      setLoading(false)
    }
    load()
  }, [])

  function switchTab(tab: ChallengeType) {
    if (tab === activeTab) return
    prevTab.current = activeTab
    setAnimating(true)
    setTimeout(() => {
      setActiveTab(tab)
      setAnimating(false)
    }, 180)
  }

  if (loading || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--color-bg)' }}>
        <div className="text-gray-400 text-sm">Loading…</div>
      </div>
    )
  }

  const existingLog = logs[activeTab]
  const isLife = activeTab === 'life'

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-bg)' }}>
      <NavBar profile={profile} />
      <main className="max-w-lg mx-auto px-5 pt-8 pb-24">

        {/* Page header */}
        <div className="mb-5">
          <h1 className="text-2xl text-gray-900" style={{ fontFamily: 'var(--font-headline)' }}>Log Today</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
        </div>

        {/* Track switcher tabs */}
        <div className="flex gap-2 p-1 bg-gray-100 rounded-xl mb-6">
          <button
            type="button"
            onClick={() => switchTab('life')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold transition-all duration-200 ${
              isLife
                ? 'bg-white text-teal-700 shadow-sm shadow-gray-200'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Heart size={15} className={isLife ? 'text-teal-600' : 'text-gray-400'} />
            Life Challenge
          </button>
          <button
            type="button"
            onClick={() => switchTab('business')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold transition-all duration-200 ${
              !isLife
                ? 'bg-white text-indigo-700 shadow-sm shadow-gray-200'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Briefcase size={15} className={!isLife ? 'text-indigo-600' : 'text-gray-400'} />
            Business Challenge
          </button>
        </div>

        {/* Existing log notice */}
        {existingLog && hasLoggedActivity(existingLog) && (
          <div className="mb-4 text-xs bg-amber-50 border border-amber-200 text-amber-700 rounded-lg px-3 py-1.5 inline-block">
            You already have progress saved for today — updating your entry
          </div>
        )}

        {/* Form with slide animation */}
        <div
          className="transition-all duration-180"
          style={{
            opacity: animating ? 0 : 1,
            transform: animating ? 'translateY(6px)' : 'translateY(0)',
          }}
        >
          <DailyLogForm
            key={activeTab}
            userId={profile.id}
            today={today}
            existingLog={existingLog}
            dietGuidelines={profile.diet_guidelines}
            challengeType={activeTab}
            onSuccess={() => { window.location.href = '/' }}
          />
        </div>
      </main>
    </div>
  )
}
