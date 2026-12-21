'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'

const EXPECTED_SIGNERS = ['Andy Milligan', 'Sam Sarsten', 'Alexia Lynn', 'Ezra McCarthy']

interface Signature {
  id: string
  signer_name: string
  signed_at: string
}

interface SignerProfile {
  first_name: string
  last_name: string
  profile_picture_url: string | null
}

function formatSignedAt(ts: string): string {
  return new Date(ts).toLocaleString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export default function SignPage() {
  const [signatures, setSignatures] = useState<Signature[]>([])
  const [profilePics, setProfilePics] = useState<Map<string, string | null>>(new Map())
  const [name, setName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [justSigned, setJustSigned] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadSignatures()
    loadProfiles()
  }, [])

  async function loadSignatures() {
    const supabase = createClient()
    const { data } = await supabase
      .from('contract_signatures')
      .select('*')
      .order('signed_at', { ascending: true })
    setSignatures(data ?? [])
    setLoading(false)
  }

  async function loadProfiles() {
    const supabase = createClient()
    const { data } = await supabase
      .from('profiles')
      .select('first_name, last_name, profile_picture_url')
      .in('first_name', ['Andy', 'Sam', 'Alexia', 'Ezra'])
    const map = new Map<string, string | null>()
    for (const p of (data ?? []) as SignerProfile[]) {
      const full = `${p.first_name} ${p.last_name}`
      const canonical = EXPECTED_SIGNERS.find(s => s.toLowerCase() === full.toLowerCase())
      if (canonical) map.set(canonical, p.profile_picture_url)
    }
    setProfilePics(map)
  }

  async function handleSign(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const trimmed = name.trim()
    const canonical = EXPECTED_SIGNERS.find(s => s.toLowerCase() === trimmed.toLowerCase())
    if (!canonical) {
      setError('Your full name must exactly match one of the four signatories listed in this agreement.')
      return
    }
    if (signatures.some(s => s.signer_name.toLowerCase() === canonical.toLowerCase())) {
      setError(`${canonical} has already signed this agreement.`)
      return
    }
    setSubmitting(true)
    const supabase = createClient()
    const { error: err } = await supabase
      .from('contract_signatures')
      .insert({ signer_name: canonical })
    if (err) {
      setError('Failed to save your signature. Please try again.')
      setSubmitting(false)
      return
    }
    await loadSignatures()
    setJustSigned(true)
    setName('')
    setSubmitting(false)
  }

  const allSigned = EXPECTED_SIGNERS.every(s =>
    signatures.some(sig => sig.signer_name.toLowerCase() === s.toLowerCase())
  )

  return (
    <div className="min-h-screen bg-gray-50">

      {/* Header */}
      <div className="bg-white/75 backdrop-blur-xl border-b border-black/[0.06] sticky top-0 z-30">
        <div className="max-w-2xl mx-auto px-5 py-3.5 flex items-center gap-3">
          <img
            src="/scaling-studio-logo.png"
            alt="Scaling Studio"
            className="h-9 w-auto shrink-0"
          />
          <div className="flex-1 min-w-0">
            <p className="text-xs text-gray-400 uppercase tracking-widest font-semibold leading-none mb-0.5">
              75 Hard Challenge · Mastermind Group
            </p>
            <h1 className="text-base font-bold text-gray-900 leading-tight">
              Accountability Agreement
            </h1>
          </div>
          {allSigned && (
            <span className="shrink-0 text-xs font-semibold bg-teal-100 text-teal-700 rounded-full px-3 py-1.5">
              ✓ Fully Executed
            </span>
          )}
        </div>
      </div>

      <main className="max-w-2xl mx-auto px-5 pt-8 pb-16 space-y-6">

        {/* Signatory status */}
        <div className="bg-white rounded-3xl ring-1 ring-black/[0.05] shadow-md p-4">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Signatories</h2>
          {loading ? (
            <p className="text-sm text-gray-400">Loading…</p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {EXPECTED_SIGNERS.map(signer => {
                const sig = signatures.find(s => s.signer_name.toLowerCase() === signer.toLowerCase())
                const pic = profilePics.get(signer)
                const initials = signer.split(' ').map(n => n[0]).join('')
                return (
                  <div key={signer} className={`flex items-center gap-2.5 p-2.5 rounded-xl ${sig ? 'bg-teal-50' : 'bg-gray-50'}`}>
                    {pic ? (
                      <img
                        src={pic}
                        alt={signer}
                        className="w-9 h-9 rounded-full object-cover border-2 border-white shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-teal-100 flex items-center justify-center text-xs font-bold text-teal-700 shrink-0">
                        {initials}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-gray-900 truncate">{signer}</p>
                      {sig ? (
                        <p className="text-xs font-medium text-teal-600">✓ Signed</p>
                      ) : (
                        <p className="text-xs text-gray-400 italic">Pending</p>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Contract text */}
        <div className="bg-white rounded-3xl ring-1 ring-black/[0.05] shadow-md overflow-hidden">
          <div className="px-4 py-2.5 border-b border-black/[0.06] flex items-center justify-between">
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Agreement Terms</h2>
            <span className="text-xs text-gray-400">Scroll to read in full</span>
          </div>
          <div className="px-5 py-4 max-h-[72vh] overflow-y-auto text-sm text-gray-800 leading-relaxed space-y-4">

            <div className="text-center space-y-1 pb-2 border-b border-black/[0.08]">
              <p className="font-bold text-base text-gray-900 uppercase tracking-wide">
                75 Hard Challenge Mastermind Accountability Agreement
              </p>
              <p className="text-xs text-gray-500">Effective Date: December 22, 2026</p>
            </div>

            <p>
              This 75 Hard Challenge Mastermind Accountability Agreement (the <span className="font-semibold">"Agreement"</span>) is entered into as of December 22, 2026 by and among the following individuals (each a <span className="font-semibold">"Member,"</span> collectively the <span className="font-semibold">"Members"</span>):
            </p>

            <ul className="list-none pl-4 space-y-0.5 text-gray-900 font-medium">
              {EXPECTED_SIGNERS.map(s => <li key={s}>• {s}</li>)}
            </ul>

            <p className="uppercase font-semibold text-gray-500 text-xs tracking-wider">Recitals</p>

            <p>
              WHEREAS, the Members desire to undertake the 75 Hard Challenge (the <span className="font-semibold">"Challenge"</span>) as a unified accountability group, running two parallel tracks, a Life Track and a Business Track, commencing Monday, December 22, 2026 (the <span className="font-semibold">"Start Date"</span>) and concluding on Saturday, March 6, 2027, upon the completion of seventy-five (75) consecutive days; and
            </p>
            <p>
              WHEREAS, the Members wish to establish binding financial consequences to incentivize full compliance with the Challenge requirements;
            </p>
            <p>
              NOW, THEREFORE, in consideration of the mutual promises set forth herein and other good and valuable consideration, the receipt and sufficiency of which are hereby acknowledged, the Members agree as follows:
            </p>

            <p className="font-bold text-gray-900">SECTION 1 — DAILY REQUIREMENTS</p>
            <p>
              The Challenge consists of two tracks. Each Member agrees to complete ALL requirements of BOTH tracks each and every calendar day for the duration of the Challenge.
            </p>
            <p className="font-semibold text-gray-900">Life Track</p>
            <div className="pl-4 space-y-1.5">
              <p>(a) Follow a structured diet of the Member's choosing, with zero cheat meals and zero alcohol consumption;</p>
              <p>(b) Complete one (1) 45-minute workout, which must take place entirely outdoors;</p>
              <p>(c) Consume a minimum of one-half (½) gallon (64 fluid ounces) of water;</p>
              <p>(d) Read a minimum of ten (10) pages of a non-fiction or educational book;</p>
              <p>(e) Take and upload one (1) daily progress photograph through the Challenge application.</p>
            </div>
            <p className="font-semibold text-gray-900">Business Track — The Rule of 100</p>
            <div className="pl-4 space-y-1.5">
              <p>(f) Complete and log one hundred (100) outreach points each day, logged by type in the Challenge application. Email, cold call, video DM, LinkedIn connection, text or direct message, and referral each count for one (1) point. A meeting counts for ten (10) points.</p>
            </div>
            <p>
              All daily requirements on both tracks must be logged and submitted no later than <span className="font-semibold">11:59 PM in the Member's designated local timezone</span> (e.g., Mountain Standard Time, Pacific Standard Time). Submission after midnight constitutes non-compliance for that calendar day.
            </p>

            <p className="font-bold text-gray-900">SECTION 2 — FINANCIAL PENALTY FOR NON-COMPLIANCE</p>
            <p>
              <span className="font-semibold">2.1.</span> Any Member who fails to satisfy all requirements set forth in Section 1, on either track, on any given calendar day shall incur a financial penalty of <span className="font-semibold">ONE HUNDRED DOLLARS ($100.00 USD)</span> for each such non-compliant day (the <span className="font-semibold">"Daily Penalty"</span>).
            </p>
            <p>
              <span className="font-semibold">2.2.</span> Each Daily Penalty shall be deposited into the Group Accountability Fund (as defined in Section 3) within seventy-two (72) hours of the non-compliant day.
            </p>
            <p>
              <span className="font-semibold">2.3.</span> Failure to timely remit the Daily Penalty shall not excuse the obligation. Such amount shall remain due and payable and shall accrue without limitation.
            </p>

            <p className="font-bold text-gray-900">SECTION 3 — GROUP ACCOUNTABILITY FUND</p>
            <p>
              <span className="font-semibold">3.1.</span> The Members shall, by unanimous agreement, designate a neutral bank account (the <span className="font-semibold">"Group Accountability Fund"</span>) to receive all penalty payments under Section 2.
            </p>
            <p>
              <span className="font-semibold">3.2.</span> No Member shall unilaterally withdraw from or control the Group Accountability Fund. Any disbursement requires the unanimous written consent of all Members.
            </p>
            <p>
              <span className="font-semibold">3.3.</span> The disposition of accumulated funds upon conclusion of the Challenge shall be determined by unanimous agreement of all Members.
            </p>

            <p className="font-bold text-gray-900">SECTION 4 — APPROVED EXEMPTIONS</p>
            <p>
              No exemptions are pre-approved as of the Start Date. Any exemption shall be recognized only by unanimous written agreement of all Members executed prior to the relevant date.
            </p>

            <p className="font-bold text-gray-900">SECTION 5 — TRACKING AND VERIFICATION</p>
            <p>
              All Members agree to log their daily activity through the official 75 Hard Challenge application at <span className="font-semibold">75hard-challenge.vercel.app</span>. A day is not considered complete until all six (6) requirements across both tracks (five on the Life Track, including the uploaded progress photograph, and the one hundred (100) point outreach goal on the Business Track) have been submitted within the application. All submissions must be completed no later than <span className="font-semibold">11:59 PM in the Member's designated local timezone</span>. Any submission received after midnight local time constitutes non-compliance for that calendar day and triggers the Daily Penalty under Section 2.
            </p>

            <p className="font-bold text-gray-900">SECTION 6 — DISPUTE RESOLUTION</p>
            <p>
              Any dispute arising under this Agreement shall first be submitted to a good-faith discussion among all Members. If unresolved within forty-eight (48) hours, the dispute shall be decided by majority vote of the non-disputing Members.
            </p>

            <p className="font-bold text-gray-900">SECTION 7 — ENTIRE AGREEMENT; AMENDMENTS</p>
            <p>
              This Agreement constitutes the entire agreement among the Members with respect to its subject matter and supersedes all prior understandings. No amendment shall be effective unless made in writing and consented to by all Members.
            </p>

            <p className="font-bold text-gray-900">SECTION 8 — HONOR SYSTEM AND MUTUAL TRUST</p>
            <p>
              <span className="font-semibold">8.1.</span> The Members acknowledge that this Agreement operates on a foundation of mutual trust, personal honor, and integrity. Compliance is self-reported through the Challenge application, and no independent verification mechanism exists beyond the Members' collective good faith.
            </p>
            <p>
              <span className="font-semibold">8.2.</span> Each Member pledges to report their daily activity truthfully, completely, and without misrepresentation, falsification, or omission of any kind.
            </p>
            <p>
              <span className="font-semibold">8.3.</span> Any Member who is found or reasonably believed to have violated the trust of the group — whether through falsification of logs, misrepresentation of compliance, or conduct contrary to the spirit of this Agreement — shall be subject to formal review and determination by the group.
            </p>
            <p>
              <span className="font-semibold">8.4.</span> The group reserves the right, by majority vote, to formally address any such violation. Remedies may include, but are not limited to, financial penalty, public acknowledgment of the breach, and revocation of that Member's trusted standing within the group.
            </p>

            <p className="font-bold text-gray-900">SECTION 9 — BINDING EFFECT OF ELECTRONIC SIGNATURE</p>
            <p>
              By affixing their electronic signature below, each Member acknowledges that: (i) they have read and understand this Agreement in its entirety; (ii) they enter into it freely and voluntarily; (iii) they agree to uphold the trust placed in them by all other Members; and (iv) their typed full name constitutes a legally binding electronic signature with the same force and effect as a handwritten signature under applicable electronic signature laws.
            </p>

            <div className="pt-2 border-t border-black/[0.08] text-xs text-gray-400 text-center">
              75 Hard Challenge Mastermind Accountability Agreement · Effective December 22, 2026
            </div>
          </div>
        </div>

        {/* Signature form or confirmation */}
        {justSigned ? (
          <div className="bg-teal-50 border border-teal-200 rounded-2xl p-6 text-center">
            <p className="font-bold text-teal-800 text-base">Your signature has been recorded.</p>
            <p className="text-sm text-teal-700 mt-1">You are now bound to the terms of this agreement. Next, create your profile to begin on December 22.</p>
            <div className="mt-4 flex flex-col sm:flex-row gap-2 justify-center">
              <Link href="/signup" className="bg-gray-900 text-white font-semibold rounded-lg px-5 py-2.5 text-sm hover:bg-gray-800 transition-colors">
                Create your profile
              </Link>
              <Link href="/login" className="bg-white border border-gray-300 text-gray-900 font-semibold rounded-lg px-5 py-2.5 text-sm hover:bg-gray-50 transition-colors">
                I already have an account — log in
              </Link>
            </div>
            <button
              onClick={() => setJustSigned(false)}
              className="mt-4 text-xs text-teal-600 hover:underline"
            >
              Back to agreement
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-3xl ring-1 ring-black/[0.05] shadow-md p-5">
            <h2 className="text-sm font-semibold text-gray-900 mb-1">Sign the Agreement</h2>
            <p className="text-xs text-gray-400 mb-4">
              Type your full name exactly as it appears above. This constitutes your binding electronic signature.
            </p>
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2 mb-3">
                {error}
              </div>
            )}
            <form onSubmit={handleSign} className="space-y-3">
              <input
                type="text"
                value={name}
                onChange={e => { setName(e.target.value); setError('') }}
                placeholder="e.g. Andy Milligan"
                className="w-full border border-black/10 bg-white rounded-xl px-3 py-3 text-sm font-medium focus:outline-none focus:ring-4 focus:ring-gray-900/10 focus:border-gray-400"
                autoComplete="name"
              />
              <button
                type="submit"
                disabled={!name.trim() || submitting}
                className="w-full bg-gray-900 text-white font-semibold rounded-lg py-3 text-sm hover:bg-gray-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {submitting ? 'Saving signature…' : 'I Agree — Sign the Agreement'}
              </button>
            </form>
          </div>
        )}

        <p className="text-center text-xs text-gray-400 pb-4">
          This electronic signature is binding. By signing you agree to all terms above.
          {allSigned && (
            <>
              {' '}<Link href="/signup" className="underline">Create your profile</Link> or <Link href="/login" className="underline">log in</Link>.
            </>
          )}
        </p>
      </main>
    </div>
  )
}
