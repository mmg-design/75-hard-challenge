import type { MemberWithStats, ChallengeType } from '@/types'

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

  return (
    <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-800">
        <h2 className="font-bold text-white">Streak Leaderboard</h2>
      </div>
      <div className="divide-y divide-gray-800">
        {sorted.map((member, i) => {
          const rank = i + 1
          const streak = member.streak
          const current = streak?.current_streak ?? 0
          const longest = streak?.longest_streak ?? 0
          const total = streak?.total_days_completed ?? 0

          return (
            <div
              key={member.id}
              className={`flex items-center gap-3 px-4 py-3 ${
                rank <= 3
                  ? isBusiness ? 'bg-indigo-950/30' : 'bg-teal-950/30'
                  : ''
              }`}
            >
              <div className="text-sm font-bold w-6 text-center">
                {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : <span className="text-gray-500">#{rank}</span>}
              </div>

              {member.profile_picture_url ? (
                <img
                  src={member.profile_picture_url}
                  alt={member.first_name}
                  className="w-8 h-8 rounded-full object-cover"
                />
              ) : (
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                  isBusiness ? 'bg-indigo-900 text-indigo-300' : 'bg-teal-900 text-teal-300'
                }`}>
                  {member.first_name[0]}
                </div>
              )}

              <div className="flex-1 min-w-0">
                <p className={`text-sm truncate ${rank <= 3 ? 'font-bold text-white' : 'font-medium text-gray-300'}`}>
                  {member.first_name} {member.last_name}
                </p>
              </div>

              <div className="flex items-center gap-4 text-right shrink-0">
                <div>
                  <p className="text-lg font-bold text-orange-400">🔥 {current}</p>
                  <p className="text-xs text-gray-500">current</p>
                </div>
                <div className="hidden sm:block">
                  <p className="text-sm font-semibold text-gray-300">{longest}</p>
                  <p className="text-xs text-gray-500">longest</p>
                </div>
                <div className="hidden sm:block">
                  <p className="text-sm font-semibold text-gray-300">{total}</p>
                  <p className="text-xs text-gray-500">total</p>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
