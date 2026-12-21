'use client'

import { useState, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signUp, INVITE_CODE } from '@/lib/auth'
import { createClient } from '@/lib/supabase'
import { uploadProfilePicture, updateProfile } from '@/lib/db'
import { TIMEZONES } from '@/lib/utils'

type Step = 'code' | 'account' | 'profile'

export default function SignupPage() {
  const router = useRouter()
  const [step, setStep] = useState<Step>('code')
  const [inviteCode, setInviteCode] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [bio, setBio] = useState('')
  const [timezone, setTimezone] = useState('America/New_York')
  const [profileFile, setProfileFile] = useState<File | null>(null)
  const [profilePreview, setProfilePreview] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      setError('Profile picture must be under 5MB')
      return
    }
    setProfileFile(file)
    setProfilePreview(URL.createObjectURL(file))
    setError('')
  }

  function handleCodeSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (inviteCode.trim().toUpperCase() !== INVITE_CODE) {
      setError('Invalid invite code. Please check with your group admin.')
      return
    }
    setError('')
    setStep('account')
  }

  function handleAccountSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    setError('')
    setStep('profile')
  }

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!profileFile) {
      setError('A profile picture is required to continue.')
      return
    }
    if (!firstName.trim() || !lastName.trim()) {
      setError('First and last name are required.')
      return
    }
    setLoading(true)
    setError('')

    const { data, error: signUpError } = await signUp(email, password, firstName, lastName, timezone)
    if (signUpError || !data.user) {
      setError(signUpError?.message ?? 'Signup failed. Please try again.')
      setLoading(false)
      return
    }

    try {
      const picUrl = await uploadProfilePicture(data.user.id, profileFile)
      await updateProfile(data.user.id, {
        first_name: firstName,
        last_name: lastName,
        bio: bio || null,
        timezone,
        profile_picture_url: picUrl,
      })
    } catch (err) {
      console.error('Profile setup error:', err)
    }

    window.location.href = '/'
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="text-center mb-10">
          <h1 className="text-4xl text-gray-900 tracking-tight">Join the Challenge</h1>
          <p className="text-gray-500 text-[15px] mt-2">
            {step === 'code' && 'Enter your invite code to get started'}
            {step === 'account' && 'Create your account'}
            {step === 'profile' && 'Set up your profile'}
          </p>
        </div>

        {/* Step indicator */}
        <div className="flex items-center justify-center gap-2 mb-6">
          {(['code', 'account', 'profile'] as Step[]).map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div className={`w-6 h-6 rounded-full text-xs flex items-center justify-center font-semibold ${
                step === s ? 'bg-teal-600 text-white' :
                (['code', 'account', 'profile'].indexOf(step) > i) ? 'bg-teal-200 text-teal-800' :
                'bg-gray-200 text-gray-500'
              }`}>
                {i + 1}
              </div>
              {i < 2 && <div className="w-6 h-px bg-gray-300" />}
            </div>
          ))}
        </div>

        <div className="bg-white rounded-3xl ring-1 ring-black/[0.05] shadow-md p-8">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2 mb-4">
              {error}
            </div>
          )}

          {/* Step 1: Invite code */}
          {step === 'code' && (
            <form onSubmit={handleCodeSubmit} className="space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-gray-600 mb-1.5">Invite Code</label>
                <input
                  type="text"
                  value={inviteCode}
                  onChange={e => setInviteCode(e.target.value)}
                  required
                  autoFocus
                  className="w-full border border-black/10 bg-white rounded-xl px-4 py-3 text-[15px] uppercase tracking-widest focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400"
                  placeholder="XXXXXXXXXX"
                />
                <p className="text-xs text-gray-400 mt-1">Get this code from your group admin</p>
              </div>
              <button
                type="submit"
                className="w-full bg-gray-900 text-white font-medium rounded-xl py-3 text-[15px] hover:bg-black"
              >
                Continue
              </button>
            </form>
          )}

          {/* Step 2: Account */}
          {step === 'account' && (
            <form onSubmit={handleAccountSubmit} className="space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-gray-600 mb-1.5">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  autoFocus
                  className="w-full border border-black/10 bg-white rounded-xl px-4 py-3 text-[15px] focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400"
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-gray-600 mb-1.5">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  className="w-full border border-black/10 bg-white rounded-xl px-4 py-3 text-[15px] focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400"
                  placeholder="Min. 8 characters"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('code')}
                  className="flex-1 bg-black/[0.05] text-gray-800 font-medium rounded-xl py-3 text-[15px] hover:bg-black/[0.08]"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-gray-900 text-white font-medium rounded-xl py-3 text-[15px] hover:bg-black"
                >
                  Continue
                </button>
              </div>
            </form>
          )}

          {/* Step 3: Profile */}
          {step === 'profile' && (
            <form onSubmit={handleProfileSubmit} className="space-y-4">
              {/* Profile picture */}
              <div className="flex flex-col items-center gap-3">
                <div
                  onClick={() => fileRef.current?.click()}
                  className="w-24 h-24 rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center cursor-pointer hover:border-teal-400 transition-colors overflow-hidden bg-gray-50"
                >
                  {profilePreview ? (
                    <img src={profilePreview} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-center">
                      <div className="text-2xl">📷</div>
                      <div className="text-xs text-gray-400 mt-1">Required</div>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="text-sm text-teal-600 font-medium hover:underline"
                >
                  {profilePreview ? 'Change photo' : 'Upload profile photo'}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-medium text-gray-600 mb-1.5">First Name</label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    required
                    className="w-full border border-black/10 bg-white rounded-xl px-4 py-3 text-[15px] focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-gray-600 mb-1.5">Last Name</label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    required
                    className="w-full border border-black/10 bg-white rounded-xl px-4 py-3 text-[15px] focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-gray-600 mb-1.5">
                  Bio / Tagline <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={bio}
                  onChange={e => setBio(e.target.value)}
                  maxLength={100}
                  className="w-full border border-black/10 bg-white rounded-xl px-4 py-3 text-[15px] focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400"
                  placeholder="e.g. Entrepreneur. Dad. Daily runner."
                />
                <p className="text-xs text-gray-400 text-right mt-0.5">{bio.length}/100</p>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-gray-600 mb-1.5">Timezone</label>
                <select
                  value={timezone}
                  onChange={e => setTimezone(e.target.value)}
                  className="w-full border border-black/10 bg-white rounded-xl px-4 py-3 text-[15px] focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-400 bg-white"
                >
                  {TIMEZONES.map(tz => (
                    <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('account')}
                  className="flex-1 bg-black/[0.05] text-gray-800 font-medium rounded-xl py-3 text-[15px] hover:bg-black/[0.08]"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={loading || !profileFile}
                  className="flex-1 bg-gray-900 text-white font-medium rounded-xl py-3 text-[15px] hover:bg-black disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? 'Creating account…' : 'Join the Challenge'}
                </button>
              </div>
            </form>
          )}
        </div>

        <p className="text-center text-sm text-gray-500 mt-4">
          Already have an account?{' '}
          <Link href="/login" className="text-teal-600 font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
