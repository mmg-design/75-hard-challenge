'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { getProfile, getUserLogs, uploadProfilePicture, updateProfile } from '@/lib/db'
import { getChallengeSettings } from '@/lib/db'
import { isLogComplete, formatDate, TIMEZONES } from '@/lib/utils'
import NavBar from '@/components/NavBar'
import ProfileStats from '@/components/ProfileStats'
import TrackToggle from '@/components/TrackToggle'
import Link from 'next/link'
import type { Profile, Streak, DailyLog, ChallengeSettings, ChallengeType } from '@/types'

export default function MyProfilePage() {
  const router = useRouter()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [streaks, setStreaks] = useState<Streak[]>([])
  const [track, setTrack] = useState<ChallengeType>('life')
  const [logs, setLogs] = useState<DailyLog[]>([])
  const [editing, setEditing] = useState(false)
  const [bio, setBio] = useState('')
  const [timezone, setTimezone] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [dietGuidelines, setDietGuidelines] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      const [p, s, settings] = await Promise.all([
        getProfile(user.id),
        supabase.from('streaks').select('*').eq('user_id', user.id).then(r => (r.data ?? []) as Streak[]),
        getChallengeSettings(),
      ])
      if (!p) { router.push('/login'); return }
      const startDate = settings?.start_date ?? '2026-12-28'
      const logs = await getUserLogs(user.id, startDate)
      setProfile(p)
      setStreaks(s)
      setLogs(logs)
      setBio(p.bio ?? '')
      setDietGuidelines(p.diet_guidelines ?? '')
      setTimezone(p.timezone)
      setFirstName(p.first_name)
      setLastName(p.last_name)
    }
    load()
  }, [])

  async function handleSave() {
    if (!profile) return
    setSaving(true)
    await updateProfile(profile.id, {
      first_name: firstName,
      last_name: lastName,
      bio: bio || null,
      diet_guidelines: dietGuidelines || null,
      timezone,
    })
    setProfile(prev => prev ? { ...prev, first_name: firstName, last_name: lastName, bio: bio || null, diet_guidelines: dietGuidelines || null, timezone } : prev)
    setSaving(false)
    setEditing(false)
    setMessage('Profile updated!')
    setTimeout(() => setMessage(''), 3000)
  }

  async function handlePicChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !profile) return
    if (file.size > 5 * 1024 * 1024) { setMessage('Photo must be under 5MB'); return }
    try {
      const url = await uploadProfilePicture(profile.id, file)
      await updateProfile(profile.id, { profile_picture_url: url })
      setProfile(prev => prev ? { ...prev, profile_picture_url: url } : prev)
      setMessage('Profile picture updated!')
      setTimeout(() => setMessage(''), 3000)
    } catch {
      setMessage('Failed to upload picture')
    }
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-400">Loading…</div>
      </div>
    )
  }

  const progressPics = logs
    .filter(l => l.progress_picture_url)
    .sort((a, b) => b.log_date.localeCompare(a.log_date))

  return (
    <div className="min-h-screen">
      <NavBar profile={profile} />
      <main className="max-w-lg mx-auto px-5 pt-8 pb-24 space-y-8">
        {message && (
          <div className="bg-teal-50 border border-teal-200 text-teal-700 text-sm rounded-lg px-3 py-2">
            {message}
          </div>
        )}

        <TrackToggle value={track} onChange={setTrack} />
        <ProfileStats
          profile={profile}
          streak={streaks.find(x => (x.challenge_type ?? 'life') === track) ?? null}
          logs={logs.filter(l => (l.challenge_type ?? 'life') === track)}
          challengeType={track}
        />
        <Link href={`/profile/${profile.id}`} className="block text-center text-sm text-teal-600 font-medium hover:underline -mt-4">
          View calendar and edit past days →
        </Link>

        {/* Edit profile */}
        <div className="glass rounded-3xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">Edit Profile</h3>
            {!editing ? (
              <button
                onClick={() => setEditing(true)}
                className="text-sm text-teal-600 font-medium hover:underline"
              >
                Edit
              </button>
            ) : (
              <button
                onClick={() => setEditing(false)}
                className="text-sm text-gray-500 hover:underline"
              >
                Cancel
              </button>
            )}
          </div>

          {/* Avatar */}
          <div className="flex items-center gap-4 mb-4">
            <div className="relative">
              {profile.profile_picture_url ? (
                <img
                  src={profile.profile_picture_url}
                  alt={profile.first_name}
                  className="w-16 h-16 rounded-full object-cover border-2 border-black/[0.06]"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-teal-100 flex items-center justify-center text-xl font-bold text-teal-700">
                  {profile.first_name[0]}
                </div>
              )}
            </div>
            <button
              onClick={() => fileRef.current?.click()}
              className="text-sm text-teal-600 font-medium hover:underline"
            >
              Change photo
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png" onChange={handlePicChange} className="hidden" />
          </div>

          {editing ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">First Name</label>
                  <input
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    className="w-full border border-black/[0.08] glass-field rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Last Name</label>
                  <input
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    className="w-full border border-black/[0.08] glass-field rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Bio</label>
                <input
                  value={bio}
                  onChange={e => setBio(e.target.value)}
                  maxLength={100}
                  className="w-full border border-black/[0.08] glass-field rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400"
                />
                <p className="text-xs text-gray-400 text-right mt-0.5">{bio.length}/100</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Dietary Guidelines</label>
                <textarea
                  value={dietGuidelines}
                  onChange={e => setDietGuidelines(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Describe your diet in 2–3 sentences (e.g. no sugar, no processed food, whole foods only…)"
                  className="w-full border border-black/[0.08] glass-field rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400 resize-none"
                />
                <p className="text-xs text-gray-400 text-right mt-0.5">{dietGuidelines.length}/500</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Timezone</label>
                <select
                  value={timezone}
                  onChange={e => setTimezone(e.target.value)}
                  className="w-full border border-black/[0.08] glass-field rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400 bg-white"
                >
                  {TIMEZONES.map(tz => (
                    <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
              <button
                onClick={handleSave}
                disabled={saving}
                className="w-full bg-teal-600 text-white font-semibold rounded-lg py-2.5 text-sm hover:bg-teal-700 transition-colors disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          ) : (
            <div className="space-y-2 text-sm text-gray-600">
              <p><span className="font-medium text-gray-800">{profile.first_name} {profile.last_name}</span></p>
              {profile.bio && <p className="text-gray-500">{profile.bio}</p>}
              {profile.diet_guidelines && (
                <div className="bg-teal-50 border border-teal-100 rounded-lg px-3 py-2">
                  <p className="text-xs font-semibold text-teal-700 mb-0.5">My Diet</p>
                  <p className="text-xs text-teal-800">{profile.diet_guidelines}</p>
                </div>
              )}
              <p className="text-gray-400 text-xs">{profile.timezone}</p>
            </div>
          )}
        </div>

        {/* Progress gallery */}
        {progressPics.length > 0 && (
          <div className="glass rounded-3xl overflow-hidden">
            <div className="px-4 py-3 border-b border-black/[0.06]">
              <h3 className="font-semibold text-gray-900">Progress Gallery</h3>
              <p className="text-xs text-gray-400 mt-0.5">{progressPics.length} photos, newest first</p>
            </div>
            <div className="grid grid-cols-3 gap-0.5">
              {progressPics.map(log => (
                <a
                  key={log.id}
                  href={log.progress_picture_url!}
                  download={`progress-${log.log_date}.jpg`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative aspect-square group"
                >
                  <img
                    src={log.progress_picture_url!}
                    alt={formatDate(log.log_date)}
                    className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-end">
                    <span className="text-white text-xs px-1 py-0.5 bg-black/40 rounded-tr opacity-0 group-hover:opacity-100 transition-opacity">
                      {formatDate(log.log_date)}
                    </span>
                  </div>
                  <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="text-white text-xs bg-black/50 rounded px-1 py-0.5">↓</span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
