'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { upsertDailyLog, uploadProgressPicture, updateProfile } from '@/lib/db'
import {
  getTodayDate,
  hasLoggedActivity,
  isLogComplete,
  WATER_GOAL_OZ,
  WATER_MAX_OZ,
  READING_GOAL_PAGES,
  READING_LESSON_MAX_CHARS,
  hasReadingLesson,
  OUTREACH_GOAL,
  OUTREACH_TYPES,
  calcOutreachCount,
  type OutreachTypeKey,
} from '@/lib/utils'
import { detectNewTrackingMilestones, notifyMilestones } from '@/lib/milestones'
import type { DailyLog, ChallengeType } from '@/types'
import {
  Mail, Phone, Video, Calendar, Users, MessageCircle, Link2, Camera,
  CheckCircle2, TrendingUp, Salad, Dumbbell, Droplets, BookOpen,
} from 'lucide-react'

interface Props {
  userId: string
  today?: string
  existingLog: DailyLog | null
  dietGuidelines?: string | null
  challengeType?: ChallengeType
  onSuccess?: () => void
}

const OUTREACH_ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  email:      Mail,
  cold_call:  Phone,
  video_dm:   Video,
  meeting:    Calendar,
  li_connect: Link2,
  text_dm:    MessageCircle,
  referral:   Users,
}

// ── Confetti particle system ──────────────────────────────────────────────────
interface Particle { id: number; x: number; y: number; tx: number; ty: number; rot: number; dur: number; color: string }

function ConfettiLayer({ particles }: { particles: Particle[] }) {
  return (
    <div className="fixed inset-0 pointer-events-none z-50" aria-hidden>
      {particles.map(p => (
        <div
          key={p.id}
          className="confetti-particle"
          style={{
            left: p.x,
            top: p.y,
            background: p.color,
            '--tx': `${p.tx}px`,
            '--ty': `${p.ty}px`,
            '--rot': `${p.rot}deg`,
            '--dur': `${p.dur}ms`,
          } as React.CSSProperties}
        />
      ))}
    </div>
  )
}

const CONFETTI_COLORS = ['#4F46E5', '#0D9488', '#F59E0B', '#EC4899', '#10B981', '#6366F1']

function parsePagesInput(raw: string): number {
  if (raw.trim() === '') return 0
  const n = parseInt(raw, 10)
  return Number.isFinite(n) ? Math.max(0, n) : 0
}

export default function DailyLogForm({ userId, today: todayProp, existingLog, dietGuidelines: initialGuidelines, challengeType = 'life', onSuccess }: Props) {
  const today = todayProp ?? getTodayDate()
  const draftKey = `75hard-draft-${userId}-${today}-${challengeType}`

  function loadDraft() {
    try {
      const raw = localStorage.getItem(draftKey)
      if (!raw) return null
      return JSON.parse(raw) as {
        diet: boolean
        outdoor: boolean
        water: number
        pages: string
        lesson: string
        picUrl: string | null
        outreachDetails: Record<string, number>
      }
    } catch { return null }
  }

  const draft = existingLog ? null : loadDraft()
  const prevLogRef = useRef<DailyLog | null>(existingLog)

  const [diet, setDiet] = useState(existingLog?.diet_complete ?? draft?.diet ?? false)
  const [outdoor, setOutdoor] = useState(existingLog?.outdoor_workout_complete ?? draft?.outdoor ?? false)
  const [water, setWater] = useState(existingLog?.water_oz ?? draft?.water ?? 0)
  const [pagesInput, setPagesInput] = useState(
    existingLog?.pages_read ? String(existingLog.pages_read) : draft?.pages ?? ''
  )
  const pages = parsePagesInput(pagesInput)
  const [lessonDraft, setLessonDraft] = useState(existingLog?.reading_lesson ?? draft?.lesson ?? '')
  const [lessonSaved, setLessonSaved] = useState(hasReadingLesson(existingLog))
  const [savingLesson, setSavingLesson] = useState(false)
  const [picPreview, setPicPreview] = useState<string | null>(existingLog?.progress_picture_url ?? draft?.picUrl ?? null)
  const [picUrl, setPicUrl] = useState<string | null>(existingLog?.progress_picture_url ?? draft?.picUrl ?? null)
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  // Business track: per-type outreach details
  const [outreachDetails, setOutreachDetails] = useState<Record<string, number>>(() => {
    if (draft?.outreachDetails) return draft.outreachDetails
    // If existing log has count, we can't reconstruct breakdown — start fresh
    return {}
  })
  const outreachCount = calcOutreachCount(outreachDetails)

  // Confetti
  const [particles, setParticles] = useState<Particle[]>([])
  const particleIdRef = useRef(0)

  function fireConfetti(e: React.MouseEvent) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const newParticles: Particle[] = Array.from({ length: 18 }, (_, i) => {
      const angle = (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.4
      const dist = 70 + Math.random() * 90
      const dur = 500 + Math.random() * 300
      return {
        id: particleIdRef.current++,
        x: cx - 4,
        y: cy - 4,
        tx: Math.cos(angle) * dist,
        ty: Math.sin(angle) * dist + 30,
        rot: (Math.random() - 0.5) * 540,
        dur,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      }
    })
    setParticles(prev => [...prev, ...newParticles])
    setTimeout(() => {
      setParticles(prev => prev.filter(p => !newParticles.find(n => n.id === p.id)))
    }, 900)
  }

  function logOutreach(key: string, delta: number, e?: React.MouseEvent) {
    if (e) fireConfetti(e)
    setOutreachDetails(prev => ({
      ...prev,
      [key]: Math.max(0, (prev[key] ?? 0) + delta),
    }))
  }

  const buildPayload = useCallback((): Omit<DailyLog, 'id' | 'created_at' | 'updated_at'> => ({
    user_id: userId,
    log_date: today,
    challenge_type: challengeType,
    diet_complete: diet,
    outdoor_workout_complete: outdoor,
    indoor_workout_complete: false,
    water_oz: water,
    pages_read: pages,
    reading_lesson: lessonSaved ? lessonDraft.trim() || null : null,
    progress_picture_url: picUrl,
    outreach_count: outreachCount,
  }), [userId, today, challengeType, diet, outdoor, water, pages, lessonSaved, lessonDraft, picUrl, outreachCount])

  const persistLog = useCallback(async (notify = true) => {
    const payload = buildPayload()
    if (!hasLoggedActivity(payload as DailyLog)) return { error: null }

    const prev = prevLogRef.current
    const { data, error: saveError } = await upsertDailyLog(payload)
    if (saveError) return { error: saveError }

    if (data) {
      const newMilestones = detectNewTrackingMilestones(prev, data)
      prevLogRef.current = data
      if (notify && newMilestones.length > 0) {
        await notifyMilestones(today, newMilestones)
      }
    }
    return { error: null }
  }, [buildPayload, today])

  useEffect(() => {
    if (existingLog) return
    try {
      localStorage.setItem(draftKey, JSON.stringify({
        diet, outdoor, water, pages: pagesInput, lesson: lessonDraft, picUrl, outreachDetails,
      }))
    } catch {}
  }, [diet, outdoor, water, pagesInput, lessonDraft, picUrl, outreachDetails, existingLog, draftKey])

  useEffect(() => {
    if (submitting || success) return
    const timer = setTimeout(() => {
      void persistLog(true).then(({ error: saveError }) => {
        if (saveError) setError('Could not sync progress. Check your connection and try again.')
      })
    }, 800)
    return () => clearTimeout(timer)
  }, [diet, outdoor, water, pages, lessonSaved, picUrl, outreachCount, submitting, success, persistLog])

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

  async function saveLesson() {
    if (pages < READING_GOAL_PAGES) {
      setError(`Enter at least ${READING_GOAL_PAGES} pages before saving a lesson.`)
      return
    }
    const trimmed = lessonDraft.trim()
    if (!trimmed) {
      setError('Write something before saving, or skip the lesson for now.')
      return
    }
    setSavingLesson(true)
    setError('')
    setLessonSaved(true)
    const payload = { ...buildPayload(), reading_lesson: trimmed }
    const prev = prevLogRef.current
    const { data, error: saveError } = await upsertDailyLog(payload)
    setSavingLesson(false)
    if (saveError) {
      setLessonSaved(false)
      setError('Failed to save lesson. Please try again.')
    } else if (data) {
      prevLogRef.current = data
    }
  }

  const logSnapshot: DailyLog = {
    id: existingLog?.id ?? '',
    user_id: userId,
    log_date: today,
    challenge_type: challengeType,
    created_at: '',
    updated_at: '',
    diet_complete: diet,
    outdoor_workout_complete: outdoor,
    indoor_workout_complete: false,
    water_oz: water,
    pages_read: pages,
    reading_lesson: lessonSaved ? lessonDraft.trim() : null,
    progress_picture_url: picUrl,
    outreach_count: outreachCount,
  }

  const isComplete = isLogComplete(logSnapshot, challengeType)
  const canSubmit = !uploading && !submitting
  const showLesson = pages >= READING_GOAL_PAGES
  const lessonCanSave = lessonDraft.trim().length > 0

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) { setError('Photo must be under 5MB'); return }
    if (!['image/jpeg', 'image/png'].includes(file.type)) { setError('Only JPG and PNG files are allowed'); return }
    setError('')
    setPicPreview(URL.createObjectURL(file))
    setUploading(true)
    try {
      const url = await uploadProgressPicture(userId, today, file)
      setPicUrl(url)
      await persistLog(true)
    } catch {
      setError('Failed to upload photo. Please try again.')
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
    const { error: submitError } = await persistLog(true)
    if (submitError) {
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
        <div className="mb-4">
          <CheckCircle2 size={56} className="text-teal-500 mx-auto animate-bounce" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2" style={{ fontFamily: 'var(--font-headline)' }}>Day logged!</h2>
        <p className="text-gray-500 text-sm max-w-xs">
          Great work! Check the dashboard to see how the group is doing.
        </p>
        {isComplete && (
          <div className="mt-4 inline-flex items-center gap-2 bg-teal-50 text-teal-700 rounded-full px-4 py-2 text-sm font-semibold">
            <CheckCircle2 size={16} /> All requirements complete!
          </div>
        )}
      </div>
    )
  }

  // ── Business track form ──────────────────────────────────────────────────────
  if (challengeType === 'business') {
    const pct = Math.min(100, Math.round((outreachCount / OUTREACH_GOAL) * 100))
    const hasBreakdown = OUTREACH_TYPES.some(t => (outreachDetails[t.key] ?? 0) > 0)

    return (
      <>
        <ConfettiLayer particles={particles} />
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2">{error}</div>
          )}

          {/* Progress card */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-md space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-50 rounded-xl">
                <TrendingUp size={22} className="text-indigo-600" />
              </div>
              <div>
                <p className="font-semibold text-gray-900 text-sm" style={{ fontFamily: 'var(--font-headline)' }}>Rule of 100 Outreaches</p>
                <p className="text-xs text-gray-500">Make 100 genuine business outreaches today</p>
              </div>
              <div className="ml-auto text-right">
                <p className={`text-2xl font-bold leading-none ${outreachCount >= OUTREACH_GOAL ? 'text-indigo-600' : 'text-gray-800'}`} style={{ fontFamily: 'var(--font-headline)' }}>
                  {outreachCount}
                </p>
                <p className="text-xs text-gray-400">/ {OUTREACH_GOAL} pts</p>
              </div>
            </div>
            <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${outreachCount >= OUTREACH_GOAL ? 'bg-indigo-500' : 'bg-indigo-400'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-gray-400">
              <span>0</span>
              <span className={outreachCount >= OUTREACH_GOAL ? 'text-indigo-600 font-semibold' : ''}>{OUTREACH_GOAL} goal</span>
            </div>
          </div>

          {/* Outreach type cards */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-3">Log by type</p>
            <div className="grid grid-cols-2 gap-3">
              {OUTREACH_TYPES.map(t => {
                const Icon = OUTREACH_ICON_MAP[t.key] ?? Mail
                const count = outreachDetails[t.key] ?? 0
                const isActive = count > 0
                return (
                  <div
                    key={t.key}
                    className={`relative bg-white rounded-2xl border p-4 shadow-sm transition-all duration-150 ${
                      isActive
                        ? 'border-indigo-300 shadow-indigo-100 shadow-md bg-indigo-50/40'
                        : 'border-gray-200 hover:border-indigo-200 hover:shadow-md'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className={`p-2 rounded-xl ${isActive ? 'bg-indigo-100' : 'bg-gray-100'}`}>
                        <Icon size={18} className={isActive ? 'text-indigo-600' : 'text-gray-500'} />
                      </div>
                      {t.points > 1 && (
                        <span className="text-xs font-bold text-amber-600 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                          ×{t.points}pts
                        </span>
                      )}
                    </div>
                    <p className={`text-xs font-semibold mb-1 ${isActive ? 'text-indigo-700' : 'text-gray-700'}`}>{t.label}</p>
                    <div className="flex items-center justify-between mt-2">
                      <button
                        type="button"
                        onClick={() => logOutreach(t.key, -1)}
                        disabled={count === 0}
                        className="w-7 h-7 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold text-base disabled:opacity-30 flex items-center justify-center transition-all"
                      >
                        −
                      </button>
                      <span className={`text-xl font-bold tabular-nums ${isActive ? 'text-indigo-700' : 'text-gray-500'}`} style={{ fontFamily: 'var(--font-headline)' }}>
                        {count}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => logOutreach(t.key, 1, e)}
                        className="w-7 h-7 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-base flex items-center justify-center transition-all shadow-sm shadow-indigo-200 active:scale-95"
                      >
                        +
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Breakdown summary */}
          {hasBreakdown && (
            <div className="bg-gray-50 rounded-xl border border-gray-200 p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-3">Today&apos;s breakdown</p>
              {OUTREACH_TYPES.filter(t => (outreachDetails[t.key] ?? 0) > 0).map(t => {
                const Icon = OUTREACH_ICON_MAP[t.key] ?? Mail
                const count = outreachDetails[t.key] ?? 0
                return (
                  <div key={t.key} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2 text-gray-600">
                      <Icon size={14} className="text-indigo-400" />
                      <span>{t.label}</span>
                    </div>
                    <div className="flex items-center gap-2 text-gray-800 font-semibold">
                      <span className="text-gray-400 font-normal text-xs">{count} × {t.points}pt{t.points > 1 ? 's' : ''}</span>
                      <span className="text-indigo-600">{count * t.points} pts</span>
                    </div>
                  </div>
                )
              })}
              <div className="border-t border-gray-200 pt-2 mt-2 flex justify-between font-bold text-sm">
                <span className="text-gray-700">Total</span>
                <span className="text-indigo-700">{outreachCount} pts</span>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className={`w-full font-semibold rounded-xl py-4 text-base text-white disabled:opacity-40 transition-all shadow-lg active:scale-[0.98] ${
              isComplete
                ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200'
                : 'bg-gray-500 hover:bg-gray-600 shadow-gray-200'
            }`}
          >
            {submitting ? 'Saving…' : isComplete ? "Log Today's Outreach ✓" : 'Log Partial Progress'}
          </button>
        </form>
      </>
    )
  }

  // ── Life track form ──────────────────────────────────────────────────────────
  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2">{error}</div>
      )}

      {/* Diet */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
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
              <button type="button" onClick={saveDietGuidelines} disabled={savingDiet} className="text-xs bg-teal-600 text-white rounded-lg px-3 py-1.5 font-semibold hover:bg-teal-700 disabled:opacity-50">
                {savingDiet ? 'Saving…' : 'Save'}
              </button>
              {guidelines && (
                <button type="button" onClick={() => { setDietDraft(guidelines); setEditingDiet(false) }} className="text-xs text-teal-600 hover:underline px-2 py-1.5">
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
              <button type="button" onClick={() => { setDietDraft(guidelines); setEditingDiet(true) }} className="shrink-0 text-teal-400 hover:text-teal-600 text-sm mt-0.5" title="Edit guidelines">✏️</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setEditingDiet(true)} className="w-full px-4 pt-3 pb-2 bg-teal-50 border-b border-teal-100 text-left">
            <p className="text-xs text-teal-600 font-medium">+ Add your dietary guidelines</p>
          </button>
        )}
        <label className="flex items-center gap-3 p-4 cursor-pointer hover:bg-gray-50 transition-colors">
          <input type="checkbox" checked={diet} onChange={e => setDiet(e.target.checked)} className="w-5 h-5 rounded accent-teal-600 cursor-pointer" />
          <div className="flex items-center gap-2">
            <Salad size={16} className="text-teal-500 shrink-0" />
            <div>
              <p className="font-medium text-gray-900 text-sm">Dietary Compliance</p>
              <p className="text-xs text-gray-400">I followed my diet today (no cheats, no alcohol)</p>
            </div>
          </div>
          {diet && <CheckCircle2 size={18} className="ml-auto text-teal-600" />}
        </label>
      </div>

      {/* Workout (single) */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
        <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
          <Dumbbell size={15} className="text-gray-500" />
          <div>
            <p className="font-medium text-gray-900 text-sm">Workout</p>
            <p className="text-xs text-gray-400">One outdoor 45-minute workout required</p>
          </div>
        </div>
        <label className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 transition-colors">
          <input type="checkbox" checked={outdoor} onChange={e => setOutdoor(e.target.checked)} className="w-5 h-5 rounded accent-teal-600" />
          <p className="font-medium text-gray-800 text-sm">Outdoor 45-minute workout</p>
          {outdoor && <CheckCircle2 size={18} className="ml-auto text-teal-600" />}
        </label>
      </div>

      {/* Water */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3 shadow-sm">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Droplets size={15} className="text-teal-500" />
            <p className="font-medium text-gray-900 text-sm">Water Intake</p>
          </div>
          <p className={`text-sm font-semibold ${water >= WATER_GOAL_OZ ? 'text-teal-600' : 'text-gray-500'}`}>
            {water} oz
            {water >= WATER_GOAL_OZ
              ? <span className="text-teal-600"> · goal met</span>
              : <span> / {WATER_GOAL_OZ} oz goal</span>}
          </p>
        </div>
        <input
          type="range"
          min={0}
          max={WATER_MAX_OZ}
          step={4}
          value={Math.min(water, WATER_MAX_OZ)}
          onChange={e => setWater(Number(e.target.value))}
          className="w-full h-2 rounded-full appearance-none cursor-pointer accent-teal-600 bg-gray-200"
        />
        <div className="flex justify-between text-xs text-gray-400">
          <span>0</span>
          <span className={water >= WATER_GOAL_OZ ? 'text-teal-600 font-semibold' : ''}>{WATER_GOAL_OZ} goal</span>
          <span>{WATER_MAX_OZ} max</span>
        </div>
      </div>

      {/* Reading */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3 shadow-sm">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <BookOpen size={15} className="text-teal-500" />
            <p className="font-medium text-gray-900 text-sm">Pages Read</p>
          </div>
          <p className={`text-sm font-semibold ${pages >= READING_GOAL_PAGES ? 'text-teal-600' : 'text-gray-500'}`}>
            {pages > 0 ? `${pages}` : '—'}/{READING_GOAL_PAGES} pages
          </p>
        </div>
        <input
          type="number"
          min={0}
          inputMode="numeric"
          value={pagesInput}
          onChange={e => {
            setPagesInput(e.target.value)
            if (parsePagesInput(e.target.value) < READING_GOAL_PAGES) setLessonSaved(false)
          }}
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          placeholder="How many pages did you read?"
        />
        <p className="text-xs text-gray-400">Minimum {READING_GOAL_PAGES} pages to complete reading</p>

        {showLesson && (
          <div className="pt-2 border-t border-gray-100 space-y-2">
            <p className="text-sm font-medium text-gray-900">What did you learn from today&apos;s reading?</p>
            <p className="text-xs text-gray-400">A small insight (optional · visible on your profile only)</p>
            <textarea
              value={lessonDraft}
              onChange={e => { setLessonDraft(e.target.value); setLessonSaved(false) }}
              maxLength={READING_LESSON_MAX_CHARS}
              rows={4}
              placeholder="What did you learn from today's reading?"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-gray-400">{lessonDraft.trim().length}/{READING_LESSON_MAX_CHARS}</span>
              <button
                type="button"
                onClick={saveLesson}
                disabled={savingLesson || !lessonCanSave}
                className="text-sm bg-teal-600 text-white font-semibold rounded-lg px-4 py-2 hover:bg-teal-700 disabled:opacity-40 shadow-sm shadow-teal-200 active:scale-95 transition-all"
              >
                {savingLesson ? 'Saving…' : lessonSaved ? '✓ Lesson saved' : 'Save lesson'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Progress picture */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3 shadow-sm">
        <div className="flex items-center gap-2">
          <Camera size={15} className="text-teal-500" />
          <div>
            <p className="font-medium text-gray-900 text-sm">Progress Picture</p>
            <p className="text-xs text-gray-400">Required to complete your daily log</p>
          </div>
        </div>
        {picPreview ? (
          <div className="relative">
            <img src={picPreview} alt="Progress" className="w-full h-48 object-cover rounded-lg" />
            {uploading && (
              <div className="absolute inset-0 bg-white/70 rounded-lg flex items-center justify-center">
                <div className="text-sm text-gray-600 font-medium">Uploading…</div>
              </div>
            )}
            {picUrl && !uploading && (
              <div className="absolute top-2 right-2 bg-teal-600 text-white text-xs rounded-full px-2 py-0.5">✓ Uploaded</div>
            )}
            <button type="button" onClick={() => fileRef.current?.click()} className="mt-2 text-sm text-teal-600 hover:underline">
              Change photo
            </button>
          </div>
        ) : (
          <div onClick={() => fileRef.current?.click()} className="border-2 border-dashed border-gray-300 rounded-lg h-36 flex flex-col items-center justify-center cursor-pointer hover:border-teal-400 transition-colors">
            <Camera size={28} className="text-gray-400 mb-1" />
            <p className="text-sm text-gray-500">Tap to upload photo</p>
          </div>
        )}
        <input ref={fileRef} type="file" accept="image/jpeg,image/png" onChange={handleFileChange} className="hidden" />
      </div>

      <button
        type="submit"
        disabled={!canSubmit}
        className={`w-full font-semibold rounded-xl py-4 text-base text-white disabled:opacity-40 transition-all shadow-lg active:scale-[0.98] ${
          isComplete
            ? 'bg-teal-600 hover:bg-teal-700 shadow-teal-200'
            : 'bg-red-500 hover:bg-red-600 shadow-red-200'
        }`}
      >
        {submitting ? 'Saving…' : uploading ? 'Uploading photo…' : isComplete ? "Log Today's Progress ✓" : 'Log Partial Progress'}
      </button>
    </form>
  )
}
