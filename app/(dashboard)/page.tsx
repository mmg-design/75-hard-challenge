'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { getMembersWithStats, getChallengeSettings, getUserLogs, getProfile, getUserLogsByType } from '@/lib/db'
import {
  getTodayDate,
  getDayNumber,
  getDaysRemaining,
  getDaysUntilStart,
  challengeHasStarted,
  hasLoggedActivity,
  isLogComplete,
  CHALLENGE_START,
} from '@/lib/utils'
import MemberCard from '@/components/MemberCard'
import ContributionGarden from '@/components/ContributionGarden'
import Leaderboard from '@/components/Leaderboard'
import NavBar from '@/components/NavBar'
import { ToastProvider, useToast } from '@/components/ToastProvider'
import { detectNewTrackingMilestones, milestoneToastMessage } from '@/lib/milestones'
import type { Profile, DailyLog, ChallengeSettings, MemberWithStats, ChallengeType } from '@/types'

const POLL_MS = 30_000

export default function DashboardPage() {
  return (
    <ToastProvider>
      <DashboardContent />
    </ToastProvider>
  )
}

function DashboardContent() {
  const { push } = useToast()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [members, setMembers] = useState<MemberWithStats[]>([])
  const [settings, setSettings] = useState<ChallengeSettings | null>(null)
  const [memberLogsMap, setMemberLogsMap] = useState<Map<string, DailyLog[]>>(new Map())
  const [myLogs, setMyLogs] = useState<DailyLog[]>([])
  const [loading, setLoading] = useState(true)
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null)
  const [activeTab, setActiveTab] = useState<ChallengeType>('life')
  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(null)
  const profileRef = useRef<Profile | null>(null)
  const logSnapshotRef = useRef<Map<string, DailyLog | null>>(new Map())

  const refreshData = useCallback(async (silent = false, tab: ChallengeType = 'life') => {
    const p = profileRef.current
    if (!p) return

    const [membersData, settingsData] = await Promise.all([
      getMembersWithStats(tab),
      getChallengeSettings(),
    ])

    const logsFromDate = settingsData?.start_date ?? CHALLENGE_START

    const [logsEntries, myLogsData] = await Promise.all([
      Promise.all(
        membersData.map(async m => {
          const logs = await getUserLogsByType(m.id, tab, logsFromDate)
          return [m.id, logs] as [string, DailyLog[]]
        })
      ),
      getUserLogsByType(p.id, tab, logsFromDate),
    ])

    if (silent) {
      for (const m of membersData) {
        const log = m.today_log
        const prev = logSnapshotRef.current.get(m.id) ?? null
        if (log) {
          for (const id of detectNewTrackingMilestones(prev, log)) {
            push(milestoneToastMessage(m.first_name, id, log))
          }
        }
        logSnapshotRef.current.set(m.id, log ?? null)
      }
    } else {
      for (const m of membersData) {
        logSnapshotRef.current.set(m.id, m.today_log ?? null)
      }
    }

    setMembers(membersData)
    setSettings(settingsData)
    setMemberLogsMap(new Map(logsEntries))
    setMyLogs(myLogsData)
    setLastSyncedAt(new Date())
    if (!silent) setLoading(false)
  }, [push])

  useEffect(() => {
    const supabase = createClient()
    let pollTimer: ReturnType<typeof setInterval> | null = null

    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/login'; return }

      const p = await getProfile(user.id)
      if (!p) { window.location.href = '/my-profile'; return }

      profileRef.current = p
      setProfile(p)
      await refreshData(false, 'life')

      channelRef.current = supabase
        .channel('daily-logs-live')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'daily_logs' },
          () => { void refreshData(true, activeTab) }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'streaks' },
          () => { void refreshData(true, activeTab) }
        )
        .subscribe()

      pollTimer = setInterval(() => { void refreshData(true, activeTab) }, POLL_MS)
    }

    init()

    return () => {
      if (pollTimer) clearInterval(pollTimer)
      if (channelRef.current) supabase.removeChannel(channelRef.current)
    }
  }, [refreshData]) // eslint-disable-line react-hooks/exhaustive-deps

  // Re-fetch when tab changes
  useEffect(() => {
    if (!profileRef.current) return
    setLoading(true)
    void refreshData(false, activeTab)
  }, [activeTab, refreshData])

  if (loading || !profile || !settings) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-gray-400 text-sm">Loading…</div>
      </div>
    )
  }

  const startDate = settings.start_date
  const dayNumber = getDayNumber(startDate)
  const daysLeft = getDaysRemaining(startDate)
  const daysUntilStart = getDaysUntilStart(startDate)
  const started = challengeHasStarted(startDate)
  const activeCount = members.filter(m => m.is_active).length
  const myMember = members.find(m => m.id === profile.id)
  const hasLoggedToday = hasLoggedActivity(myMember?.today_log ?? null)
  const hasCompletedToday = isLogComplete(myMember?.today_log ?? null, activeTab)

  const sortedMembers = [...members].sort((a, b) => {
    const aStreak = a.streak?.current_streak ?? 0
    const bStreak = b.streak?.current_streak ?? 0
    return bStreak - aStreak ||
      `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`)
  })

  const isLife = activeTab === 'life'

  return (
    <div className="min-h-screen bg-gray-950">
      <NavBar profile={profile} />

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">

        {/* ── Challenge Tab Switcher ─────────────────────────────────────── */}
        <div className="bg-gray-900 rounded-2xl p-1.5 flex gap-1.5">
          <button
            onClick={() => setActiveTab('life')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold transition-all ${
              isLife
                ? 'bg-teal-600 text-white shadow-lg shadow-teal-900/50'
                : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
            }`}
          >
            <span>💪</span>
            <span>Life Challenge</span>
          </button>
          <button
            onClick={() => setActiveTab('business')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold transition-all ${
              !isLife
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/50'
                : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
            }`}
          >
            <span>📞</span>
            <span>Business Challenge</span>
          </button>
        </div>

        {/* ── Challenge Header ──────────────────────────────────────────── */}
        <div className={`rounded-2xl border p-5 ${
          isLife
            ? 'bg-gradient-to-br from-gray-900 to-teal-950 border-teal-900/50'
            : 'bg-gradient-to-br from-gray-900 to-indigo-950 border-indigo-900/50'
        }`}>
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-bold text-white">
                {isLife ? '75 Hard — Life' : '75 Hard — Business'}
              </h1>
              <p className="text-sm text-gray-400 mt-0.5">
                {isLife
                  ? 'Diet · Workout · Water · Reading · Progress photo'
                  : 'Rule of 100: 100 outreaches every single day'}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {started
                  ? `Started ${new Date(startDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} · ${daysLeft} days remaining`
                  : `Starts ${new Date(startDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} · ${daysUntilStart} day${daysUntilStart !== 1 ? 's' : ''} to go`}
              </p>
            </div>
            <div className="text-right">
              {started ? (
                <>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-0.5">Day</p>
                  <p className={`text-3xl font-bold leading-none ${isLife ? 'text-teal-400' : 'text-indigo-400'}`}>{dayNumber}</p>
                  <p className="text-xs text-gray-500 mt-0.5">of 75</p>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-0.5">Starts in</p>
                  <p className={`text-3xl font-bold leading-none ${isLife ? 'text-teal-400' : 'text-indigo-400'}`}>{daysUntilStart}</p>
                  <p className="text-xs text-gray-500 mt-0.5">days</p>
                </>
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center gap-4 text-sm flex-wrap">
            <div className="flex items-center gap-1.5 text-gray-400">
              <span>👥</span>
              <span className="font-medium text-gray-300">{activeCount}</span>
              <span>members active</span>
            </div>
            {lastSyncedAt && (
              <span className="text-xs text-gray-600">
                Updated {lastSyncedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
              </span>
            )}
            {!hasLoggedToday && (
              <button
                onClick={() => { window.location.href = `/log-progress?track=${activeTab}` }}
                className={`ml-auto text-white text-sm font-semibold rounded-lg px-4 py-2 transition-colors ${
                  isLife ? 'bg-teal-600 hover:bg-teal-500' : 'bg-indigo-600 hover:bg-indigo-500'
                }`}
              >
                Log Today ✍️
              </button>
            )}
            {hasLoggedToday && !hasCompletedToday && (
              <button
                onClick={() => { window.location.href = `/log-progress?track=${activeTab}` }}
                className="ml-auto text-amber-400 text-sm font-medium hover:underline"
              >
                Continue today&apos;s log →
              </button>
            )}
            {hasCompletedToday && (
              <span className={`ml-auto text-sm font-medium ${isLife ? 'text-teal-400' : 'text-indigo-400'}`}>✅ Day complete!</span>
            )}
          </div>

          <div className="mt-4">
            <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${isLife ? 'bg-teal-500' : 'bg-indigo-500'}`}
                style={{ width: `${Math.round((dayNumber / 75) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-gray-600 mt-1">
              <span>Day 1</span>
              <span>Day 75</span>
            </div>
          </div>
        </div>

        {/* ── Members ──────────────────────────────────────────────────── */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-lg font-bold text-white">Members</h2>
            <span className="flex items-center gap-1 text-xs text-teal-500 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse inline-block" />
              Live · refreshes every 30s
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {sortedMembers.map((member, i) => (
              <MemberCard
                key={member.id}
                member={member}
                rank={i + 1}
                recentLogs={memberLogsMap.get(member.id) ?? []}
                startDate={startDate}
                challengeType={activeTab}
              />
            ))}
          </div>
        </div>

        {/* ── My Activity ──────────────────────────────────────────────── */}
        <div>
          <h2 className="text-lg font-bold text-white mb-3">My Activity</h2>
          <ContributionGarden
            logs={myLogs}
            startDate={startDate}
            userId={profile.id}
            userName={profile.first_name}
            userPicUrl={profile.profile_picture_url}
            challengeType={activeTab}
          />
        </div>

        {/* ── Leaderboard ──────────────────────────────────────────────── */}
        <div>
          <h2 className="text-lg font-bold text-white mb-3">Leaderboard</h2>
          <Leaderboard members={members} challengeType={activeTab} />
        </div>
      </main>

      <Link
        href="/sign"
        className="fixed bottom-5 right-5 z-40 flex items-center gap-3 bg-gray-900 border border-gray-700 shadow-lg rounded-2xl pl-3 pr-4 py-3 hover:shadow-xl hover:border-gray-500 transition-all"
      >
        <span className="text-2xl leading-none">📄</span>
        <div>
          <p className="text-xs text-gray-500 leading-none mb-0.5">Mastermind</p>
          <p className="text-sm font-semibold text-white leading-none">Your Commitment</p>
        </div>
      </Link>
    </div>
  )
}
