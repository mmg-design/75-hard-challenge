'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import {
  getAllProfiles,
  getChallengeSettings,
  updateChallengeSettings,
  updateProfile,
  upsertDailyLog,
  getDailyLog,
  getAuditLogs,
  insertAuditLog,
} from '@/lib/db'
import NavBar from '@/components/NavBar'
import type { Profile, ChallengeSettings } from '@/types'

type Tab = 'members' | 'settings' | 'logs' | 'manual-log'

export default function AdminPage() {
  const router = useRouter()
  const [currentProfile, setCurrentProfile] = useState<Profile | null>(null)
  const [members, setMembers] = useState<Profile[]>([])
  const [settings, setSettings] = useState<ChallengeSettings | null>(null)
  const [auditLogs, setAuditLogs] = useState<any[]>([])
  const [tab, setTab] = useState<Tab>('members')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  // Settings form
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [savingSettings, setSavingSettings] = useState(false)

  // Manual log form
  const [manualUserId, setManualUserId] = useState('')
  const [manualDate, setManualDate] = useState(new Date().toLocaleDateString('en-CA'))
  const [manualDiet, setManualDiet] = useState(false)
  const [manualOutdoor, setManualOutdoor] = useState(false)
  const [manualIndoor, setManualIndoor] = useState(false)
  const [manualWater, setManualWater] = useState(0)
  const [manualPages, setManualPages] = useState(0)
  const [manualLogging, setManualLogging] = useState(false)

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }

      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()

      if (!profile?.is_admin) { router.push('/'); return }

      const [allMembers, s, aLogs] = await Promise.all([
        getAllProfiles(),
        getChallengeSettings(),
        getAuditLogs(),
      ])

      setCurrentProfile(profile)
      setMembers(allMembers)
      setSettings(s)
      setAuditLogs(aLogs)
      setStartDate(s?.start_date ?? '2026-12-22')
      setEndDate(s?.end_date ?? '2027-03-06')
      setLoading(false)
    }
    load()
  }, [])

  function flash(msg: string) {
    setMessage(msg)
    setTimeout(() => setMessage(''), 4000)
  }

  async function handleToggleActive(member: Profile) {
    if (!currentProfile) return
    await updateProfile(member.id, { is_active: !member.is_active })
    await insertAuditLog(currentProfile.id, member.is_active ? 'deactivate_member' : 'reactivate_member', member.id, { name: `${member.first_name} ${member.last_name}` })
    setMembers(prev => prev.map(m => m.id === member.id ? { ...m, is_active: !m.is_active } : m))
    flash(`${member.first_name} ${member.is_active ? 'deactivated' : 'reactivated'}`)
  }

  async function handleSaveSettings() {
    if (!settings || !currentProfile) return
    setSavingSettings(true)
    await updateChallengeSettings(settings.id, { start_date: startDate, end_date: endDate })
    await insertAuditLog(currentProfile.id, 'update_challenge_settings', undefined, { start_date: startDate, end_date: endDate })
    setSettings(prev => prev ? { ...prev, start_date: startDate, end_date: endDate } : prev)
    setSavingSettings(false)
    flash('Challenge settings saved!')
  }

  async function handleManualLog() {
    if (!manualUserId || !currentProfile) return
    setManualLogging(true)
    const { error } = await upsertDailyLog({
      user_id: manualUserId,
      log_date: manualDate,
      challenge_type: 'life',
      diet_complete: manualDiet,
      outdoor_workout_complete: manualOutdoor,
      indoor_workout_complete: manualIndoor,
      water_oz: manualWater,
      pages_read: manualPages,
      progress_picture_url: null,
      outreach_count: 0,
    })
    if (!error) {
      const member = members.find(m => m.id === manualUserId)
      await insertAuditLog(currentProfile.id, 'manual_log', manualUserId, {
        date: manualDate,
        member: `${member?.first_name} ${member?.last_name}`,
      })
      flash(`Log saved for ${member?.first_name} on ${manualDate}`)
    }
    setManualLogging(false)
  }

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-gray-400">Loading…</div>
  }

  if (!currentProfile) return null

  const tabs: { key: Tab; label: string }[] = [
    { key: 'members', label: 'Members' },
    { key: 'settings', label: 'Settings' },
    { key: 'manual-log', label: 'Manual Log' },
    { key: 'logs', label: 'Audit Log' },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <NavBar profile={currentProfile} />
      <main className="max-w-3xl mx-auto px-5 pt-8 pb-24">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Admin Panel</h1>
          <p className="text-sm text-gray-400 mt-0.5">Only visible to you, Andy</p>
        </div>

        {message && (
          <div className="bg-teal-50 border border-teal-200 text-teal-700 text-sm rounded-lg px-3 py-2 mb-4">
            {message}
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-6">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                tab === t.key ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Members tab */}
        {tab === 'members' && (
          <div className="space-y-3">
            {members.map(member => (
              <div key={member.id} className="bg-white rounded-2xl ring-1 ring-black/[0.05] shadow-sm p-4 flex items-center gap-3">
                {member.profile_picture_url ? (
                  <img src={member.profile_picture_url} alt={member.first_name} className="w-10 h-10 rounded-full object-cover" />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-teal-100 flex items-center justify-center font-bold text-teal-700">
                    {member.first_name[0]}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900 text-sm">
                    {member.first_name} {member.last_name}
                    {member.is_admin && <span className="ml-2 text-xs bg-teal-100 text-teal-700 rounded-full px-2 py-0.5">Admin</span>}
                  </p>
                  <p className="text-xs text-gray-400">{member.email}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-xs rounded-full px-2 py-0.5 ${member.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                    {member.is_active ? 'Active' : 'Inactive'}
                  </span>
                  {!member.is_admin && (
                    <button
                      onClick={() => handleToggleActive(member)}
                      className="text-xs text-gray-500 hover:text-red-500 border border-black/[0.08] rounded-lg px-2 py-1 hover:border-red-200 transition-colors"
                    >
                      {member.is_active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Settings tab */}
        {tab === 'settings' && (
          <div className="bg-white rounded-2xl ring-1 ring-black/[0.05] shadow-sm p-5 space-y-4">
            <h3 className="font-semibold text-gray-900">Challenge Dates</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-medium text-gray-600 mb-1.5">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  className="w-full border border-black/10 bg-white rounded-xl px-4 py-3 text-[15px] focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-gray-600 mb-1.5">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={e => setEndDate(e.target.value)}
                  className="w-full border border-black/10 bg-white rounded-xl px-4 py-3 text-[15px] focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400"
                />
              </div>
            </div>
            <p className="text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
              ⚠️ Changing dates recalculates all streaks. This affects everyone.
            </p>
            <button
              onClick={handleSaveSettings}
              disabled={savingSettings}
              className="w-full bg-teal-600 text-white font-semibold rounded-lg py-2.5 text-sm hover:bg-teal-700 transition-colors disabled:opacity-60"
            >
              {savingSettings ? 'Saving…' : 'Save Settings'}
            </button>
          </div>
        )}

        {/* Manual Log tab */}
        {tab === 'manual-log' && (
          <div className="bg-white rounded-2xl ring-1 ring-black/[0.05] shadow-sm p-5 space-y-4">
            <h3 className="font-semibold text-gray-900">Log a Day for a Member</h3>
            <p className="text-xs text-gray-400">Use this if a member forgot to log and asked you to do it for them.</p>

            <div>
              <label className="block text-[13px] font-medium text-gray-600 mb-1.5">Member</label>
              <select
                value={manualUserId}
                onChange={e => setManualUserId(e.target.value)}
                className="w-full border border-black/10 bg-white rounded-xl px-4 py-3 text-[15px] focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400 bg-white"
              >
                <option value="">Select a member…</option>
                {members.map(m => (
                  <option key={m.id} value={m.id}>{m.first_name} {m.last_name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-gray-600 mb-1.5">Date</label>
              <input
                type="date"
                value={manualDate}
                onChange={e => setManualDate(e.target.value)}
                className="w-full border border-black/10 bg-white rounded-xl px-4 py-3 text-[15px] focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400"
              />
            </div>

            <div className="space-y-2">
              {[
                { label: 'Diet complete', val: manualDiet, set: setManualDiet },
                { label: 'Outdoor workout', val: manualOutdoor, set: setManualOutdoor },
                { label: 'Indoor workout', val: manualIndoor, set: setManualIndoor },
              ].map(f => (
                <label key={f.label} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={f.val}
                    onChange={e => f.set(e.target.checked)}
                    className="w-4 h-4 rounded accent-teal-600"
                  />
                  {f.label}
                </label>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-medium text-gray-600 mb-1.5">Water (oz)</label>
                <input
                  type="number"
                  min={0}
                  max={64}
                  value={manualWater}
                  onChange={e => setManualWater(Number(e.target.value))}
                  className="w-full border border-black/10 bg-white rounded-xl px-4 py-3 text-[15px] focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-gray-600 mb-1.5">Pages read</label>
                <input
                  type="number"
                  min={0}
                  value={manualPages}
                  onChange={e => setManualPages(Number(e.target.value))}
                  className="w-full border border-black/10 bg-white rounded-xl px-4 py-3 text-[15px] focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400"
                />
              </div>
            </div>

            <button
              onClick={handleManualLog}
              disabled={!manualUserId || manualLogging}
              className="w-full bg-teal-600 text-white font-semibold rounded-lg py-2.5 text-sm hover:bg-teal-700 transition-colors disabled:opacity-60"
            >
              {manualLogging ? 'Saving…' : 'Save Log'}
            </button>
          </div>
        )}

        {/* Audit log tab */}
        {tab === 'logs' && (
          <div className="bg-white rounded-2xl ring-1 ring-black/[0.05] shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-black/[0.06]">
              <h3 className="font-semibold text-gray-900">Audit Log</h3>
              <p className="text-xs text-gray-400">Last 100 admin actions</p>
            </div>
            {auditLogs.length === 0 ? (
              <p className="text-sm text-gray-400 px-4 py-6 text-center">No admin actions yet</p>
            ) : (
              <div className="divide-y divide-black/[0.06]">
                {auditLogs.map((log: any) => (
                  <div key={log.id} className="px-4 py-3 text-sm">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-medium text-gray-800">{log.action.replace(/_/g, ' ')}</span>
                      <span className="text-xs text-gray-400 shrink-0">
                        {new Date(log.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    {log.target && (
                      <p className="text-xs text-gray-500 mt-0.5">
                        Target: {log.target.first_name} {log.target.last_name}
                      </p>
                    )}
                    {log.details && (
                      <p className="text-xs text-gray-400 font-mono mt-0.5">
                        {JSON.stringify(log.details)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
