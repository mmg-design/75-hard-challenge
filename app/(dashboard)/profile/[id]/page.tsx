'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { isLogComplete, countMetrics, formatDate, hasLoggedActivity, OUTREACH_GOAL, OUTREACH_TYPES } from '@/lib/utils'
import { Salad, Footprints, Droplets, BookOpen } from 'lucide-react'
import TrackToggle from '@/components/TrackToggle'
import NavBar from '@/components/NavBar'
import ProfileStats from '@/components/ProfileStats'
import ContributionGarden from '@/components/ContributionGarden'
import ProfileCalendar from '@/components/ProfileCalendar'
import PhotoLightbox from '@/components/PhotoLightbox'
import type { DailyLog, Profile, Streak, ChallengeSettings, ChallengeType } from '@/types'

const METRIC_DEFS = [
  { Icon: Salad,      label: 'Diet',    done: (l: DailyLog) => l.diet_complete },
  { Icon: Footprints, label: 'Workout', done: (l: DailyLog) => l.outdoor_workout_complete },
  { Icon: Droplets,   label: 'Water',   done: (l: DailyLog) => l.water_oz >= 64,   detail: (l: DailyLog) => `${l.water_oz} oz` },
  { Icon: BookOpen,   label: 'Reading', done: (l: DailyLog) => l.pages_read >= 10, detail: (l: DailyLog) => `${l.pages_read} pg` },
]

export default function MemberProfilePage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string

  const [currentProfile, setCurrentProfile] = useState<Profile | null>(null)
  const [memberProfile, setMemberProfile] = useState<Profile | null>(null)
  const [streaks, setStreaks] = useState<Streak[]>([])
  const [allLogs, setAllLogs] = useState<DailyLog[]>([])
  const [track, setTrack] = useState<ChallengeType>('life')
  const [startDate, setStartDate] = useState('2026-12-22')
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
        supabase.from('streaks').select('*').eq('user_id', id),
        supabase.from('challenge_settings').select('*').order('created_at', { ascending: false }).limit(1),
      ])

      if (!cp) { router.replace('/login'); return }
      if (!mp) { setNotFound(true); setLoading(false); return }

      const settings = settingsRows?.[0] as ChallengeSettings | undefined
      const start = settings?.start_date ?? '2026-12-22'

      const { data: logsData } = await supabase
        .from('daily_logs').select('*').eq('user_id', id).gte('log_date', start)
        .order('log_date', { ascending: false })

      setCurrentProfile(cp as Profile)
      setMemberProfile(mp as Profile)
      setStreaks((st ?? []) as Streak[])
      setStartDate(start)
      setAllLogs((logsData ?? []) as DailyLog[])
      setLoading(false)
    }
    load()
  }, [id, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-400 text-sm">Loading…</div>
      </div>
    )
  }

  if (notFound || !memberProfile || !currentProfile) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3">
        <p className="text-gray-500">Profile not found.</p>
        <Link href="/" className="text-teal-600 text-sm hover:underline">← Dashboard</Link>
      </div>
    )
  }

  const isBusiness = track === 'business'
  const logs = allLogs.filter(l => (l.challenge_type ?? 'life') === track)
  const streak = streaks.find(x => (x.challenge_type ?? 'life') === track) ?? null
  const sortedLogs = [...logs].filter(l => hasLoggedActivity(l)).sort((a, b) => b.log_date.localeCompare(a.log_date))
  const progressPics = allLogs.filter(l => l.progress_picture_url).sort((a, b) => b.log_date.localeCompare(a.log_date))

  return (
    <div className="min-h-screen">
      <NavBar profile={currentProfile} />
      <main className="max-w-6xl mx-auto px-5 pt-8 pb-24">

        <Link href="/" className="inline-flex items-center gap-1 text-sm text-teal-600 hover:underline mb-5 block">
          ← Dashboard
        </Link>

        <div className="flex flex-col md:flex-row gap-5 items-start">

          {/* ── Left sidebar (sticky on desktop) ── */}
          <div className="w-full md:w-80 shrink-0 md:sticky md:top-6 space-y-4">
            <ProfileStats profile={memberProfile} streak={streak} logs={logs} challengeType={track} />
          </div>

          {/* ── Right main content ── */}
          <div className="flex-1 min-w-0 space-y-5">

            <TrackToggle value={track} onChange={setTrack} />

            <ProfileCalendar logs={logs} startDate={startDate} allowEdit={currentProfile.id === memberProfile.id} challengeType={track} />

            <ContributionGarden
              logs={logs}
              startDate={startDate}
              userId={id}
              userName={memberProfile.first_name}
              userPicUrl={memberProfile.profile_picture_url}
              challengeType={track}
            />

            {/* Day-by-day log history */}
            <div className="glass rounded-3xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-black/[0.06] flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900">Daily Log History</h3>
                  <p className="text-xs text-gray-400 mt-0.5">{sortedLogs.length} day{sortedLogs.length !== 1 ? 's' : ''} logged</p>
                </div>
                {!isBusiness && (
                  <div className="flex gap-2.5 text-gray-400">
                    {METRIC_DEFS.map(m => (
                      <span key={m.label} title={m.label}><m.Icon className="w-4 h-4" /></span>
                    ))}
                  </div>
                )}
              </div>

              {sortedLogs.length === 0 ? (
                <p className="px-5 py-6 text-sm text-gray-400 text-center">No days logged yet.</p>
              ) : (
                <div className="divide-y divide-black/[0.06]">
                  {sortedLogs.map(log => {
                    const complete = isLogComplete(log, track)
                    const metrics = countMetrics(log, track)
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

                        {isBusiness ? (
                          <div className="flex flex-wrap gap-1.5 flex-1">
                            <span className="text-sm font-semibold text-gray-900 tabular-nums mr-1">{log.outreach_count}</span>
                            {OUTREACH_TYPES.filter(t => (log.outreach_details?.[t.key] ?? 0) > 0).map(t => (
                              <span key={t.key} className="text-[11px] rounded-full bg-indigo-50 text-indigo-700 px-2 py-0.5 tabular-nums">
                                {t.label} {log.outreach_details[t.key]}
                              </span>
                            ))}
                          </div>
                        ) : (
                        <div className="flex gap-2.5 flex-1">
                          {METRIC_DEFS.map(m => {
                            const done = m.done(log)
                            return (
                              <div
                                key={m.label}
                                title={'detail' in m && m.detail ? `${m.label}: ${m.detail(log)}` : m.label}
                                className={`flex flex-col items-center transition-opacity ${done ? 'opacity-100' : 'opacity-20'}`}
                              >
                                <m.Icon className={`w-[18px] h-[18px] ${done ? 'text-teal-500' : 'text-gray-400'}`} />
                                {'detail' in m && m.detail && (
                                  <span className={`text-[10px] leading-none mt-0.5 font-medium ${done ? 'text-teal-600' : 'text-gray-400'}`}>
                                    {m.detail(log)}
                                  </span>
                                )}
                              </div>
                            )
                          })}
                        </div>
                        )}

                        <span className={`shrink-0 text-xs font-semibold rounded-full px-2 py-1 ${
                          complete
                            ? isBusiness ? 'bg-indigo-100 text-indigo-700' : 'bg-teal-100 text-teal-700'
                            : isBusiness || metrics >= 3
                            ? 'bg-amber-50 text-amber-600'
                            : 'bg-red-50 text-red-400'
                        }`}>
                          {complete ? (isBusiness ? `✓ ${OUTREACH_GOAL}` : '✓ All') : isBusiness ? `${log.outreach_count}/${OUTREACH_GOAL}` : `${metrics}/5`}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Progress photo gallery */}
            {progressPics.length > 0 && (
              <div className="glass rounded-3xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-black/[0.06] flex items-center justify-between">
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
                      {isLogComplete(log, 'life') && (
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
                  complete: isLogComplete(l, 'life'),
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
