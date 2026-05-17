'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { getMembersWithStats, getChallengeSettings, getUserLogs, getProfile } from '@/lib/db'
import { getTodayDate, getYesterdayDate, getDayNumber, getDaysRemaining, getDaysUntilStart, challengeHasStarted } from '@/lib/utils'
import MemberCard from '@/components/MemberCard'
import ContributionGarden from '@/components/ContributionGarden'
import Leaderboard from '@/components/Leaderboard'
import NavBar from '@/components/NavBar'
import type { Profile, DailyLog, ChallengeSettings, MemberWithStats } from '@/types'

export default function DashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [members, setMembers] = useState<MemberWithStats[]>([])
  const [settings, setSettings] = useState<ChallengeSettings | null>(null)
  const [memberLogsMap, setMemberLogsMap] = useState<Map<string, DailyLog[]>>(new Map())
  const [myLogs, setMyLogs] = useState<DailyLog[]>([])
  const [loading, setLoading] = useState(true)
  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(null)

  useEffect(() => {
    const supabase = createClient()

    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/login'; return }

      const p = await getProfile(user.id)
      if (!p) { window.location.href = '/my-profile'; return }

      const todayStr = getTodayDate(p.timezone)
      const yesterdayStr = getYesterdayDate(p.timezone)

      const [membersData, settingsData] = await Promise.all([
        getMembersWithStats(todayStr, yesterdayStr),
        getChallengeSettings(),
      ])

      const startDate = settingsData?.start_date ?? '2026-05-16'

      const sevenDaysAgo = new Date()
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
      const sevenDaysAgoStr = sevenDaysAgo.toLocaleDateString('en-CA')

      const [logsEntries, myLogsData] = await Promise.all([
        Promise.all(
          membersData.map(async m => {
            const logs = await getUserLogs(m.id, sevenDaysAgoStr)
            return [m.id, logs] as [string, DailyLog[]]
          })
        ),
        getUserLogs(user.id, startDate),
      ])

      setProfile(p)
      setMembers(membersData)
      setSettings(settingsData)
      setMemberLogsMap(new Map(logsEntries))
      setMyLogs(myLogsData)
      setLoading(false)

      // Subscribe to live updates for today's logs
      channelRef.current = supabase
        .channel('today-logs-live')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'daily_logs', filter: `log_date=eq.${todayStr}` },
          (payload) => {
            const updated = payload.new as DailyLog
            setMembers(prev => prev.map(m =>
              m.id === updated.user_id ? { ...m, today_log: updated } : m
            ))
            if (updated.user_id === user.id) {
              setMyLogs(prev => {
                const idx = prev.findIndex(l => l.log_date === updated.log_date)
                if (idx >= 0) return prev.map(l => l.log_date === updated.log_date ? updated : l)
                return [updated, ...prev]
              })
            }
          }
        )
        .subscribe()
    }

    load()

    return () => {
      if (channelRef.current) supabase.removeChannel(channelRef.current)
    }
  }, [])

  if (loading || !profile || !settings) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-400 text-sm">Loading…</div>
      </div>
    )
  }

  const startDate = settings.start_date
  const endDate = settings.end_date
  const dayNumber = getDayNumber(startDate)
  const daysLeft = getDaysRemaining(startDate)
  const daysUntilStart = getDaysUntilStart(startDate)
  const started = challengeHasStarted(startDate)
  const activeCount = members.filter(m => m.is_active).length
  const hasLoggedToday = members.find(m => m.id === profile.id)?.today_log !== null

  const sortedMembers = [...members].sort((a, b) => {
    const aStreak = a.streak?.current_streak ?? 0
    const bStreak = b.streak?.current_streak ?? 0
    return bStreak - aStreak ||
      `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`)
  })

  return (
    <div className="min-h-screen bg-gray-50">
      <NavBar profile={profile} />

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Header */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-bold text-gray-900">75 Hard Challenge</h1>
              <p className="text-sm text-gray-500 mt-0.5">
                {started
                  ? `Started ${new Date(startDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} · ${daysLeft} days remaining`
                  : `Starts ${new Date(startDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} · ${daysUntilStart} day${daysUntilStart !== 1 ? 's' : ''} to go`}
              </p>
            </div>
            <div className="text-right">
              {started ? (
                <>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-0.5">Day</p>
                  <p className="text-3xl font-bold text-teal-600 leading-none">{dayNumber}</p>
                  <p className="text-xs text-gray-400 mt-0.5">of 75</p>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-0.5">Starts in</p>
                  <p className="text-3xl font-bold text-teal-600 leading-none">{daysUntilStart}</p>
                  <p className="text-xs text-gray-400 mt-0.5">days</p>
                </>
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center gap-4 text-sm">
            <div className="flex items-center gap-1.5 text-gray-600">
              <span>👥</span>
              <span className="font-medium">{activeCount}</span>
              <span>members active</span>
            </div>
            {!hasLoggedToday && (
              <button
                onClick={() => { window.location.href = '/log-progress' }}
                className="ml-auto bg-teal-600 text-white text-sm font-semibold rounded-lg px-4 py-2 hover:bg-teal-700 transition-colors"
              >
                Log Today ✍️
              </button>
            )}
            {hasLoggedToday && (
              <span className="ml-auto text-teal-600 text-sm font-medium">✅ Logged today!</span>
            )}
          </div>

          {/* Global progress bar */}
          <div className="mt-4">
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-500 rounded-full transition-all"
                style={{ width: `${Math.round((dayNumber / 75) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>Day 1</span>
              <span>Day 75</span>
            </div>
          </div>
        </div>

        {/* Member cards */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-lg font-bold text-gray-900">Members</h2>
            <span className="flex items-center gap-1 text-xs text-teal-600 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse inline-block" />
              Live
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {sortedMembers.map((member, i) => (
              <MemberCard
                key={member.id}
                member={member}
                rank={i + 1}
                recentLogs={memberLogsMap.get(member.id) ?? []}
              />
            ))}
          </div>
        </div>

        {/* My contribution garden */}
        <div>
          <h2 className="text-lg font-bold text-gray-900 mb-3">My Activity</h2>
          <ContributionGarden
            logs={myLogs}
            startDate={startDate}
            userId={profile.id}
            userName={profile.first_name}
            userPicUrl={profile.profile_picture_url}
          />
        </div>

        {/* Leaderboard */}
        <div>
          <h2 className="text-lg font-bold text-gray-900 mb-3">Leaderboard</h2>
          <Leaderboard members={members} />
        </div>
      </main>

      {/* Your Commitment floating widget */}
      <Link
        href="/sign"
        className="fixed bottom-5 left-5 z-50 flex items-center gap-3 bg-white border border-gray-200 shadow-lg rounded-2xl pl-3 pr-4 py-3 hover:shadow-xl hover:border-gray-300 transition-all"
      >
        <span className="text-2xl leading-none">📄</span>
        <div>
          <p className="text-xs text-gray-400 leading-none mb-0.5">Mastermind</p>
          <p className="text-sm font-semibold text-gray-900 leading-none">Your Commitment</p>
        </div>
      </Link>
    </div>
  )
}
