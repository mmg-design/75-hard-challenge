'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { isLogComplete, countMetrics, formatDate, hasReadingLesson, hasLoggedActivity, normalizeLogDate } from '@/lib/utils'
import NavBar from '@/components/NavBar'
import ProfileStats from '@/components/ProfileStats'
import ContributionGarden from '@/components/ContributionGarden'
import ProfileCalendar from '@/components/ProfileCalendar'
import PhotoLightbox from '@/components/PhotoLightbox'
import type { DailyLog, Profile, Streak, ChallengeSettings } from '@/types'

const METRIC_DEFS = [
  { icon: '🥗', label: 'Diet',    done: (l: DailyLog) => l.diet_complete },
  { icon: '🏃', label: 'Outdoor', done: (l: DailyLog) => l.outdoor_workout_complete },
  { icon: '🏋️', label: 'Indoor',  done: (l: DailyLog) => l.indoor_workout_complete },
  { icon: '💧', label: 'Water',   done: (l: DailyLog) => l.water_oz >= 64,   detail: (l: DailyLog) => `${l.water_oz} oz` },
  { icon: '📖', label: 'Reading', done: (l: DailyLog) => l.pages_read >= 10, detail: (l: DailyLog) => `${l.pages_read} pg` },
]

export default function MemberProfilePage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string

  const [currentProfile, setCurrentProfile] = useState<Profile | null>(null)
  const [memberProfile, setMemberProfile] = useState<Profile | null>(null)
  const [streak, setStreak] = useState<Streak | null>(null)
  const [logs, setLogs] = useState<DailyLog[]>([])
  const [startDate, setStartDate] = useState('2026-05-16')
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.replace('/login'); return }

      const [
        { data: cp },
        { data: mp },
        { data: st },
        { data: settingsRows },
      ] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).single(),
        supabase.from('profiles').select('*').eq('id', id).single(),
        supabase.from('streaks').select('*').eq('user_id', id).single(),
        supabase.from('challenge_settings').select('*').order('created_at', { ascending: false }).limit(1),
      ])

      if (!cp) { router.replace('/login'); return }
      if (!mp) { setNotFound(true); setLoading(false); return }

      const settings = settingsRows?.[0] as ChallengeSettings | undefined
      const start = normalizeLogDate(settings?.start_date ?? '2026-05-16')

      const { data: logsData } = await supabase
        .from('daily_logs').select('*').eq('user_id', id).gte('log_date', start)
        .order('log_date', { ascending: false })

      setCurrentProfile(cp as Profile)
      setMemberProfile(mp as Profile)
      setStreak(st as Streak | null)
      setStartDate(start)
      setLogs((logsData ?? []).map(l => ({ ...l, log_date: normalizeLogDate(String(l.log_date)) })) as DailyLog[])
      setLoading(false)
    }
    load()
  }, [id, router])

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-400 text-sm">Loading…</div>
      </div>
    )
  }

  if (notFound || !memberProfile || !currentProfile) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-3">
        <p className="text-gray-500">Profile not found.</p>
        <Link href="/" className="text-teal-600 text-sm hover:underline">← Dashboard</Link>
      </div>
    )
  }

  const sortedLogs = [...logs].filter(hasLoggedActivity).sort((a, b) => b.log_date.localeCompare(a.log_date))
  const progressPics = logs.filter(l => l.progress_picture_url).sort((a, b) => b.log_date.localeCompare(a.log_date))
  const lessons = sortedLogs.filter(l => hasReadingLesson(l))

  return (
    <div className="min-h-screen bg-gray-50">
      <NavBar profile={currentProfile} />
      <main className="max-w-6xl mx-auto px-4 py-6">

        <Link href="/" className="inline-flex items-center gap-1 text-sm text-teal-600 hover:underline mb-5 block">
          ← Dashboard
        </Link>

        <div className="flex flex-col md:flex-row gap-5 items-start">

          {/* ── Left sidebar (sticky on desktop) ── */}
          <div className="w-full md:w-80 shrink-0 md:sticky md:top-6 space-y-4">
            <ProfileStats profile={memberProfile} streak={streak} logs={logs} />
          </div>

          {/* ── Right main content ── */}
          <div className="flex-1 min-w-0 space-y-5">

            <ProfileCalendar logs={logs} startDate={startDate} />

            {lessons.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-gray-100">
                  <h3 className="font-semibold text-gray-900">Reading Lessons</h3>
                  <p className="text-xs text-gray-400 mt-0.5">Visible on profiles only · newest first</p>
                </div>
                <div className="divide-y divide-gray-100">
                  {lessons.map(log => (
                    <div key={log.id} className="px-5 py-4">
                      <p className="text-xs font-semibold text-teal-700 mb-1">
                        {formatDate(log.log_date)} · {log.pages_read} pages
                      </p>
                      <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">
                        {log.reading_lesson}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <ContributionGarden
              logs={logs}
              startDate={startDate}
              userId={id}
              userName={memberProfile.first_name}
              userPicUrl={memberProfile.profile_picture_url}
            />

            {/* Day-by-day log history */}
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900">Daily Log History</h3>
                  <p className="text-xs text-gray-400 mt-0.5">{sortedLogs.length} day{sortedLogs.length !== 1 ? 's' : ''} logged</p>
                </div>
                <div className="flex gap-2 text-base" title="Diet · Outdoor · Indoor · Water · Reading">
                  {METRIC_DEFS.map(m => (
                    <span key={m.label} title={m.label}>{m.icon}</span>
                  ))}
                </div>
              </div>

              {sortedLogs.length === 0 ? (
                <p className="px-5 py-6 text-sm text-gray-400 text-center">No days logged yet.</p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {sortedLogs.map(log => {
                    const complete = isLogComplete(log)
                    const metrics = countMetrics(log)
                    return (
                      <div key={log.id} className="px-5 py-3 flex items-center gap-3">
                        <div className="w-14 shrink-0">
                          <p className="text-xs font-semibold text-gray-800 leading-tight">
                            {formatDate(log.log_date).split(' ')[0]}
                          </p>
                          <p className="text-xs text-gray-400 leading-tight">
                            {formatDate(log.log_date).split(' ')[1]}
                          </p>
                        </div>

                        <div className="flex gap-2.5 flex-1">
                          {METRIC_DEFS.map(m => {
                            const done = m.done(log)
                            return (
                              <div
                                key={m.label}
                                title={'detail' in m && m.detail ? `${m.label}: ${m.detail(log)}` : m.label}
                                className={`flex flex-col items-center transition-opacity ${done ? 'opacity-100' : 'opacity-20'}`}
                              >
                                <span className="text-lg leading-none">{m.icon}</span>
                                {'detail' in m && m.detail && (
                                  <span className={`text-[10px] leading-none mt-0.5 font-medium ${done ? 'text-teal-600' : 'text-gray-400'}`}>
                                    {m.detail(log)}
                                  </span>
                                )}
                              </div>
                            )
                          })}
                        </div>

                        <span className={`shrink-0 text-xs font-semibold rounded-full px-2 py-1 ${
                          complete
                            ? 'bg-teal-100 text-teal-700'
                            : metrics >= 3
                            ? 'bg-amber-50 text-amber-600'
                            : 'bg-red-50 text-red-400'
                        }`}>
                          {complete ? '✓ All' : `${metrics}/5`}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Progress photo gallery */}
            {progressPics.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-900">Progress Photos</h3>
                    <p className="text-xs text-gray-400 mt-0.5">{progressPics.length} photos · newest first</p>
                  </div>
                  <button
                    onClick={() => setLightboxIndex(0)}
                    className="text-xs text-teal-600 font-medium hover:underline"
                  >
                    View all →
                  </button>
                </div>
                <div className="grid grid-cols-3 md:grid-cols-4 gap-0.5">
                  {progressPics.map((log, i) => (
                    <button
                      key={log.id}
                      onClick={() => setLightboxIndex(i)}
                      className="relative aspect-[3/4] group text-left"
                    >
                      <img
                        src={log.progress_picture_url!}
                        alt={formatDate(log.log_date)}
                        className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-end">
                        <span className="text-white text-xs px-1.5 py-1 bg-black/50 w-full opacity-0 group-hover:opacity-100 transition-opacity">
                          {formatDate(log.log_date)}
                        </span>
                      </div>
                      {isLogComplete(log) && (
                        <div className="absolute top-1 right-1 w-5 h-5 bg-teal-500 rounded-full flex items-center justify-center">
                          <span className="text-white text-xs font-bold">✓</span>
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {lightboxIndex !== null && progressPics.length > 0 && (
              <PhotoLightbox
                photos={progressPics.map(l => ({
                  url: l.progress_picture_url!,
                  date: l.log_date,
                  complete: isLogComplete(l),
                }))}
                initialIndex={lightboxIndex}
                onClose={() => setLightboxIndex(null)}
              />
            )}

          </div>
        </div>
      </main>
    </div>
  )
}
