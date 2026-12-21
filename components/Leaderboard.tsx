import type { MemberWithStats, ChallengeType } from '@/types'
import { Flame } from 'lucide-react'

interface Props {
  members: MemberWithStats[]
  challengeType?: ChallengeType
}

export default function Leaderboard({ members, challengeType = 'life' }: Props) {
  const isBusiness = challengeType === 'business'

  const sorted = [...members].sort((a, b) => {
    const aStreak = a.streak?.current_streak ?? 0
    const bStreak = b.streak?.current_streak ?? 0
    return bStreak - aStreak || `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`)
  })

  const rankLabel = (rank: number) => {
    if (rank === 1) return <span className="text-yellow-500 font-bold text-sm">#1</span>
    if (rank === 2) return <span className="text-gray-400 font-bold text-sm">#2</span>
    if (rank === 3) return <span className="text-orange-400 font-bold text-sm">#3</span>
    return <span className="text-gray-400 text-sm">#{rank}</span>
  }

  return (
    <div className="bg-white rounded-3xl overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
      <div className="px-6 py-4 border-b border-black/[0.06]">
        <h2 className="text-lg text-gray-900" style={{ fontFamily: 'var(--font-headline)' }}>Streak Leaderboard</h2>
      </div>
      <div className="divide-y divide-black/[0.06]">
        {sorted.map((member, i) => {
          const rank = i + 1
          const streak = member.streak
          const current = streak?.current_streak ?? 0
          const longest = streak?.longest_streak ?? 0
          const total = streak?.total_days_completed ?? 0

          return (
            <div
              key={member.id}
              className={`flex items-center gap-4 px-6 py-4 ${
                rank <= 3
                  ? isBusiness ? 'bg-indigo-50/50' : 'bg-teal-50/50'
                  : ''
              }`}
            >
              <div className="text-sm font-bold w-6 text-center shrink-0">
                {rankLabel(rank)}
              </div>

              {member.profile_picture_url ? (
                <img
                  src={member.profile_picture_url}
                  alt={member.first_name}
                  className="w-9 h-9 rounded-full object-cover ring-1 ring-black/10"
                />
              ) : (
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                  isBusiness ? 'bg-indigo-100 text-indigo-600' : 'bg-teal-100 text-teal-700'
                }`}>
                  {member.first_name[0]}
                </div>
              )}

              <div className="flex-1 min-w-0">
                <p className={`text-sm truncate ${rank <= 3 ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'}`}>
                  {member.first_name} {member.last_name}
                </p>
              </div>

              <div className="flex items-center gap-4 text-right shrink-0">
                <div>
                  <p className={`text-lg font-bold flex items-center gap-1 ${isBusiness ? 'text-indigo-500' : 'text-orange-500'}`}>
                    <Flame className="w-4 h-4" />
                    {current}
                  </p>
                  <p className="text-xs text-gray-400">current</p>
                </div>
                <div className="hidden sm:block">
                  <p className="text-sm font-semibold text-gray-700">{longest}</p>
                  <p className="text-xs text-gray-400">longest</p>
                </div>
                <div className="hidden sm:block">
                  <p className="text-sm font-semibold text-gray-700">{total}</p>
                  <p className="text-xs text-gray-400">total</p>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
