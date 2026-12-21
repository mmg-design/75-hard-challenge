'use client'

import { Heart, Briefcase } from 'lucide-react'
import type { ChallengeType } from '@/types'

interface Props {
  value: ChallengeType
  onChange: (t: ChallengeType) => void
}

/** Segmented Life / Business switch used on profile pages. */
export default function TrackToggle({ value, onChange }: Props) {
  const isLife = value === 'life'
  return (
    <div className="flex gap-1 p-1 glass-inset rounded-xl">
      <button
        type="button"
        onClick={() => onChange('life')}
        className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-medium ${
          isLife ? 'glass-active text-teal-700' : 'text-gray-500 hover:text-gray-800'
        }`}
      >
        <Heart size={14} className={isLife ? 'text-teal-600' : 'text-gray-400'} />
        Life
      </button>
      <button
        type="button"
        onClick={() => onChange('business')}
        className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-medium ${
          !isLife ? 'glass-active text-indigo-700' : 'text-gray-500 hover:text-gray-800'
        }`}
      >
        <Briefcase size={14} className={!isLife ? 'text-indigo-600' : 'text-gray-400'} />
        Business
      </button>
    </div>
  )
}
