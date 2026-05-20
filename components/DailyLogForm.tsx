'use client'

import { useState, useRef, useEffect } from 'react'
import { upsertDailyLog, uploadProgressPicture, updateProfile } from '@/lib/db'
import { getTodayDate, hasLoggedActivity, isLogComplete } from '@/lib/utils'
import type { DailyLog } from '@/types'

interface Props {
  userId: string
  today?: string
  existingLog: DailyLog | null
  dietGuidelines?: string | null
  onSuccess?: () => void
}

export default function DailyLogForm({ userId, today: todayProp, existingLog, dietGuidelines: initialGuidelines, onSuccess }: Props) {
  const today = todayProp ?? getTodayDate()
  const draftKey = `75hard-draft-${userId}-${today}`

  function loadDraft() {
    try {
      const raw = localStorage.getItem(draftKey)
      if (!raw) return null
      return JSON.parse(raw) as { diet: boolean; outdoor: boolean; indoor: boolean; water: number; pages: number; picUrl: string | null }
    } catch { return null }
  }

  const draft = existingLog ? null : loadDraft()

  const [diet, setDiet] = useState(existingLog?.diet_complete ?? draft?.diet ?? false)
  const [outdoor, setOutdoor] = useState(existingLog?.outdoor_workout_complete ?? draft?.outdoor ?? false)
  const [indoor, setIndoor] = useState(existingLog?.indoor_workout_complete ?? draft?.indoor ?? false)
  const [water, setWater] = useState(existingLog?.water_oz ?? draft?.water ?? 0)
  const [pages, setPages] = useState(existingLog?.pages_read ?? draft?.pages ?? 0)
  const [picFile, setPicFile] = useState<File | null>(null)
  const [picPreview, setPicPreview] = useState<string | null>(existingLog?.progress_picture_url ?? draft?.picUrl ?? null)
  const [picUrl, setPicUrl] = useState<string | null>(existingLog?.progress_picture_url ?? draft?.picUrl ?? null)
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  // Persist draft to localStorage on every change
  useEffect(() => {
    if (existingLog) return
    try {
      localStorage.setItem(draftKey, JSON.stringify({ diet, outdoor, indoor, water, pages, picUrl }))
    } catch {}
  }, [diet, outdoor, indoor, water, pages, picUrl])

  // Auto-save only after the user has entered real progress (avoids empty rows for every visitor)
  useEffect(() => {
    if (submitting || success) return
    const draft = {
      user_id: userId,
      log_date: today,
      diet_complete: diet,
      outdoor_workout_complete: outdoor,
      indoor_workout_complete: indoor,
      water_oz: water,
      pages_read: pages,
      progress_picture_url: picUrl,
    }
    if (!hasLoggedActivity(draft as DailyLog)) return

    const timer = setTimeout(async () => {
      const { error: saveError } = await upsertDailyLog(draft)
      if (saveError) {
        setError('Could not sync progress. Check your connection and try again.')
      }
    }, 800)
    return () => clearTimeout(timer)
  }, [diet, outdoor, indoor, water, pages, picUrl, submitting, success, today, userId])

  // Dietary guidelines inline edit
  const [guidelines, setGuidelines] = useState(initialGuidelines ?? '')
  const [editingDiet, setEditingDiet] = useState(!initialGuidelines)
  const [dietDraft, setDietDraft] = useState(initialGuidelines ?? '')
  const [savingDiet, setSavingDiet] = useState(false)

  async function saveDietGuidelines() {
    setSavingDiet(true)
    await updateProfile(userId, { diet_guidelines: dietDraft.trim() || null })
    setGuidelines(dietDraft.trim())
    setEditingDiet(false)
    setSavingDiet(false)
  }

  const isComplete =
    diet && outdoor && indoor && water >= 64 && pages >= 10 && (picUrl !== null || picFile !== null)

  const canSubmit = !uploading && !submitting

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      setError('Photo must be under 5MB')
      return
    }
    const validTypes = ['image/jpeg', 'image/png']
    if (!validTypes.includes(file.type)) {
      setError('Only JPG and PNG files are allowed')
      return
    }
    setError('')
    setPicFile(file)
    setPicPreview(URL.createObjectURL(file))

    // Upload immediately for a better UX
    setUploading(true)
    try {
      const url = await uploadProgressPicture(userId, today, file)
      setPicUrl(url)
    } catch (err) {
      setError('Failed to upload photo. Please try again.')
      setPicFile(null)
      setPicPreview(existingLog?.progress_picture_url ?? null)
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setSubmitting(true)
    setError('')

    const { error: submitError } = await upsertDailyLog({
      user_id: userId,
      log_date: today,
      diet_complete: diet,
      outdoor_workout_complete: outdoor,
      indoor_workout_complete: indoor,
      water_oz: water,
      pages_read: pages,
      progress_picture_url: picUrl,
    })

    if (submitError) {
      console.error('upsertDailyLog failed', submitError)
      setError('Failed to save your log. Please try again.')
      setSubmitting(false)
      return
    }

    try { localStorage.removeItem(draftKey) } catch {}
    setSuccess(true)
    setSubmitting(false)
    onSuccess?.()
  }

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="text-6xl mb-4 animate-bounce">🎉</div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Day logged!</h2>
        <p className="text-gray-500 text-sm max-w-xs">
          Great work! Check the dashboard to see how the group is doing.
        </p>
        {isLogComplete({
          id: '', user_id: userId, log_date: today, created_at: '', updated_at: '',
          diet_complete: diet, outdoor_workout_complete: outdoor, indoor_workout_complete: indoor,
          water_oz: water, pages_read: pages, progress_picture_url: picUrl,
        }) && (
          <div className="mt-4 inline-flex items-center gap-2 bg-teal-50 text-teal-700 rounded-full px-4 py-2 text-sm font-semibold">
            <span>✅</span> All 5 metrics complete!
          </div>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      {/* Diet */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {editingDiet ? (
          <div className="px-4 pt-3 pb-3 bg-teal-50 border-b border-teal-100 space-y-2">
            <p className="text-xs font-semibold text-teal-700">Your Diet Guidelines</p>
            <textarea
              value={dietDraft}
              onChange={e => setDietDraft(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Describe your diet (e.g. whole foods, no processed sugar, no alcohol…)"
              className="w-full border border-teal-200 rounded-lg px-3 py-2 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-teal-400 bg-white resize-none"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={saveDietGuidelines}
                disabled={savingDiet}
                className="text-xs bg-teal-600 text-white rounded-lg px-3 py-1.5 font-semibold hover:bg-teal-700 disabled:opacity-50"
              >
                {savingDiet ? 'Saving…' : 'Save'}
              </button>
              {guidelines && (
                <button
                  type="button"
                  onClick={() => { setDietDraft(guidelines); setEditingDiet(false) }}
                  className="text-xs text-teal-600 hover:underline px-2 py-1.5"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        ) : guidelines ? (
          <div className="px-4 pt-3 pb-2 bg-teal-50 border-b border-teal-100">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-teal-700 mb-0.5">Your Diet</p>
                <p className="text-xs text-teal-800 leading-relaxed">{guidelines}</p>
              </div>
              <button
                type="button"
                onClick={() => { setDietDraft(guidelines); setEditingDiet(true) }}
                className="shrink-0 text-teal-400 hover:text-teal-600 text-sm mt-0.5"
                title="Edit guidelines"
              >
                ✏️
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditingDiet(true)}
            className="w-full px-4 pt-3 pb-2 bg-teal-50 border-b border-teal-100 text-left"
          >
            <p className="text-xs text-teal-600 font-medium">+ Add your dietary guidelines</p>
            <p className="text-xs text-teal-400">Describe what you're eating on this challenge</p>
          </button>
        )}
        <label className="flex items-center gap-3 p-4 cursor-pointer hover:border-teal-400 transition-colors">
          <input
            type="checkbox"
            checked={diet}
            onChange={e => setDiet(e.target.checked)}
            className="w-5 h-5 rounded accent-teal-600 cursor-pointer"
          />
          <div>
            <p className="font-medium text-gray-900 text-sm">Dietary Compliance</p>
            <p className="text-xs text-gray-400">I followed my diet today (no cheats, no alcohol)</p>
          </div>
          {diet && <span className="ml-auto text-teal-600">✓</span>}
        </label>
      </div>

      {/* Workouts */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100">
          <p className="font-medium text-gray-900 text-sm">Workouts</p>
          <p className="text-xs text-gray-400">Both are required</p>
        </div>
        <label className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 border-b border-gray-100">
          <input
            type="checkbox"
            checked={outdoor}
            onChange={e => setOutdoor(e.target.checked)}
            className="w-5 h-5 rounded accent-teal-600 cursor-pointer"
          />
          <div>
            <p className="font-medium text-gray-800 text-sm">Outdoor 45-minute workout</p>
          </div>
          {outdoor && <span className="ml-auto text-teal-600">✓</span>}
        </label>
        <label className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50">
          <input
            type="checkbox"
            checked={indoor}
            onChange={e => setIndoor(e.target.checked)}
            className="w-5 h-5 rounded accent-teal-600 cursor-pointer"
          />
          <div>
            <p className="font-medium text-gray-800 text-sm">Indoor 45-minute workout</p>
          </div>
          {indoor && <span className="ml-auto text-teal-600">✓</span>}
        </label>
      </div>

      {/* Water */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
        <div className="flex justify-between items-baseline">
          <p className="font-medium text-gray-900 text-sm">Water Intake</p>
          <p className={`text-sm font-semibold ${water >= 64 ? 'text-teal-600' : 'text-gray-500'}`}>
            {water}/64 oz ({Math.round((water / 64) * 100)}%)
          </p>
        </div>
        <input
          type="range"
          min={0}
          max={64}
          step={4}
          value={water}
          onChange={e => setWater(Number(e.target.value))}
          className="w-full h-2 rounded-full appearance-none cursor-pointer accent-teal-600 bg-gray-200"
        />
        <div className="flex justify-between text-xs text-gray-400">
          <span>0 oz</span>
          <span>32 oz</span>
          <span>64 oz</span>
        </div>
      </div>

      {/* Reading */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-2">
        <div className="flex justify-between items-baseline">
          <p className="font-medium text-gray-900 text-sm">Pages Read</p>
          <p className={`text-sm font-semibold ${pages >= 10 ? 'text-teal-600' : 'text-gray-500'}`}>
            {pages}/10 pages
          </p>
        </div>
        <input
          type="number"
          min={0}
          value={pages}
          onChange={e => setPages(Math.max(0, Number(e.target.value)))}
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          placeholder="Pages read today"
        />
        <p className="text-xs text-gray-400">Goal is 10 pages minimum</p>
      </div>

      {/* Progress Picture */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
        <div>
          <p className="font-medium text-gray-900 text-sm">Progress Picture</p>
          <p className="text-xs text-gray-400">Required to complete your daily log</p>
        </div>

        {picPreview ? (
          <div className="relative">
            <img
              src={picPreview}
              alt="Progress"
              className="w-full h-48 object-cover rounded-lg"
            />
            {uploading && (
              <div className="absolute inset-0 bg-white/70 rounded-lg flex items-center justify-center">
                <div className="text-sm text-gray-600 font-medium">Uploading…</div>
              </div>
            )}
            {picUrl && !uploading && (
              <div className="absolute top-2 right-2 bg-teal-600 text-white text-xs rounded-full px-2 py-0.5">
                ✓ Uploaded
              </div>
            )}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-2 text-sm text-teal-600 hover:underline"
            >
              Change photo
            </button>
          </div>
        ) : (
          <div
            onClick={() => fileRef.current?.click()}
            className="border-2 border-dashed border-gray-300 rounded-lg h-36 flex flex-col items-center justify-center cursor-pointer hover:border-teal-400 transition-colors"
          >
            <div className="text-3xl mb-1">📸</div>
            <p className="text-sm text-gray-500">Tap to upload photo</p>
            <p className="text-xs text-gray-400">JPG or PNG, max 5MB</p>
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {/* Metric summary */}
      <div className="bg-gray-50 rounded-xl p-4">
        <p className="text-xs font-medium text-gray-500 mb-2 uppercase tracking-wide">Today's Progress</p>
        <div className="grid grid-cols-5 gap-2 text-center">
          {[
            { label: 'Diet', done: diet },
            { label: 'Outdoor', done: outdoor },
            { label: 'Indoor', done: indoor },
            { label: 'Water', done: water >= 64 },
            { label: 'Reading', done: pages >= 10 },
          ].map(m => (
            <div key={m.label}>
              <div className={`text-lg ${m.done ? '' : 'opacity-30'}`}>{m.done ? '✅' : '⬜'}</div>
              <div className="text-xs text-gray-500 mt-0.5">{m.label}</div>
            </div>
          ))}
        </div>
      </div>

      {!isComplete && !submitting && !uploading && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
          <p className="font-semibold mb-0.5">⚠️ You haven't completed all the goals today.</p>
          <p className="text-xs text-red-500">Your partial progress will be logged for group accountability.</p>
        </div>
      )}

      <button
        type="submit"
        disabled={!canSubmit}
        className={`w-full font-semibold rounded-xl py-4 text-base transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-white ${
          isComplete
            ? 'bg-teal-600 hover:bg-teal-700'
            : 'bg-red-500 hover:bg-red-600'
        }`}
      >
        {submitting ? 'Saving…' : uploading ? 'Uploading photo…' : isComplete ? 'Log Today\'s Progress' : 'Log Partial Progress'}
      </button>
    </form>
  )
}
