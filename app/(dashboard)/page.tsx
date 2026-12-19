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
import { Dumbbell, Phone, Users, PenLine } from 'lucide-react'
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
  const [tabAnimKey, setTabAnimKey] = useState(0)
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
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--color-bg)' }}>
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
    <div className="min-h-screen" style={{ background: 'var(--color-bg)' }}>
      <NavBar profile={profile} />

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">

        {/* ── Challenge Tab Switcher ─────────────────────────────────────── */}
        <div className="bg-white rounded-2xl p-1.5 flex gap-1.5 border border-gray-200" style={{ boxShadow: 'var(--shadow-subtle)' }}>
          <button
            onClick={() => { setActiveTab('life'); setTabAnimKey(k => k + 1) }}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold transition-all ${
              isLife
                ? 'bg-teal-500 text-white'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Dumbbell className="w-4 h-4" />
            <span>Life Challenge</span>
          </button>
          <button
            onClick={() => { setActiveTab('business'); setTabAnimKey(k => k + 1) }}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold transition-all ${
              !isLife
                ? 'bg-indigo-500 text-white'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Phone className="w-4 h-4" />
            <span>Business Challenge</span>
          </button>
        </div>

        {/* ── Animated tab content ──────────────────────────────────────── */}
        <div key={tabAnimKey} className="tab-animate-enter space-y-6">

        {/* ── Challenge Header ──────────────────────────────────────────── */}
        <div className={`bg-white rounded-2xl border p-5 ${
          isLife ? 'border-teal-200' : 'border-indigo-200'
        }`} style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl" style={{ fontFamily: 'var(--font-headline)', color: 'var(--color-text)' }}>
                {isLife ? '75 Hard — Life' : '75 Hard — Business'}
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                {isLife
                  ? 'Diet · Workout · Water · Reading · Progress photo'
                  : 'Rule of 100: 100 outreaches every single day'}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                {started
                  ? `Started ${new Date(startDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} · ${daysLeft} days remaining`
                  : `Starts ${new Date(startDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} · ${daysUntilStart} day${daysUntilStart !== 1 ? 's' : ''} to go`}
              </p>
            </div>
            <div className="text-right">
              {started ? (
                <>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-0.5">Day</p>
                  <p className={`text-3xl font-bold leading-none ${isLife ? 'text-teal-500' : 'text-indigo-500'}`} style={{ fontFamily: 'var(--font-headline)' }}>{dayNumber}</p>
                  <p className="text-xs text-gray-400 mt-0.5">of 75</p>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-0.5">Starts in</p>
                  <p className={`text-3xl font-bold leading-none ${isLife ? 'text-teal-500' : 'text-indigo-500'}`} style={{ fontFamily: 'var(--font-headline)' }}>{daysUntilStart}</p>
                  <p className="text-xs text-gray-400 mt-0.5">days</p>
                </>
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center gap-4 text-sm flex-wrap">
            <div className="flex items-center gap-1.5 text-gray-500">
              <Users className="w-4 h-4 text-gray-400" />
              <span className="font-medium text-gray-700">{activeCount}</span>
              <span>members active</span>
            </div>
            {lastSyncedAt && (
              <span className="text-xs text-gray-400">
                Updated {lastSyncedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
              </span>
            )}
            {!hasLoggedToday && (
              <button
                onClick={() => { window.location.href = `/log-progress?track=${activeTab}` }}
                className={`ml-auto text-white text-sm font-semibold rounded-lg px-4 py-2 transition-colors flex items-center gap-2 ${
                  isLife ? 'bg-teal-500 hover:bg-teal-600' : 'bg-indigo-500 hover:bg-indigo-600'
                }`}
              >
                <PenLine className="w-4 h-4" />
                Log today
              </button>
            )}
            {hasLoggedToday && !hasCompletedToday && (
              <button
                onClick={() => { window.location.href = `/log-progress?track=${activeTab}` }}
                className={`ml-auto text-sm font-medium hover:underline ${isLife ? 'text-teal-600' : 'text-indigo-600'}`}
              >
                Continue today&apos;s log →
              </button>
            )}
            {hasCompletedToday && (
              <span className={`ml-auto text-sm font-medium ${isLife ? 'text-teal-600' : 'text-indigo-600'}`}>
                Day complete
              </span>
            )}
          </div>

          <div className="mt-4">
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${isLife ? 'bg-teal-500' : 'bg-indigo-500'}`}
                style={{ width: `${Math.round((dayNumber / 75) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>Day 1</span>
              <span>Day 75</span>
            </div>
          </div>
        </div>

        {/* ── Members ──────────────────────────────────────────────────── */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-lg font-semibold text-gray-900">Members</h2>
            <span className="flex items-center gap-1 text-xs text-gray-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse inline-block" />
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
                startDate={startDate}
                challengeType={activeTab}
                currentUserId={profile.id}
                onLogUpdated={() => refreshData(true, activeTab)}
              />
            ))}
          </div>
        </div>

        {/* ── My Activity ──────────────────────────────────────────────── */}
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-3">My Activity</h2>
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
          <h2 className="text-lg font-semibold text-gray-900 mb-3">Leaderboard</h2>
          <Leaderboard members={members} challengeType={activeTab} />
        </div>

        </div>
      </main>

      <Link
        href="/sign"
        className="fixed bottom-5 right-5 z-40 flex items-center gap-3 bg-white border border-gray-200 rounded-2xl pl-3 pr-4 py-3 hover:shadow-md hover:border-gray-300 transition-all"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isLife ? 'bg-teal-100' : 'bg-indigo-100'}`}>
          <PenLine className={`w-4 h-4 ${isLife ? 'text-teal-600' : 'text-indigo-600'}`} />
        </div>
        <div>
          <p className="text-xs text-gray-400 leading-none mb-0.5">Mastermind</p>
          <p className="text-sm font-semibold text-gray-900 leading-none">Your Commitment</p>
        </div>
      </Link>
    </div>
  )
}
