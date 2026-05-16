import type { MemberWithStats } from '@/types'

interface Props {
  members: MemberWithStats[]
}

export default function Leaderboard({ members }: Props) {
  const sorted = [...members].sort((a, b) => {
    const aStreak = a.streak?.current_streak ?? 0
    const bStreak = b.streak?.current_streak ?? 0
    return bStreak - aStreak || `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`)
  })

  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-100">
        <h2 className="font-bold text-gray-900">Streak Leaderboard</h2>
      </div>
      <div className="divide-y divide-gray-100">
        {sorted.map((member, i) => {
          const rank = i + 1
          const streak = member.streak
          const current = streak?.current_streak ?? 0
          const longest = streak?.longest_streak ?? 0
          const total = streak?.total_days_completed ?? 0

          return (
            <div
              key={member.id}
              className={`flex items-center gap-3 px-4 py-3 ${rank <= 3 ? 'bg-teal-50/40' : ''}`}
            >
              <div className={`text-sm font-bold w-6 text-center ${
                rank === 1 ? 'text-yellow-500' :
                rank === 2 ? 'text-gray-400' :
                rank === 3 ? 'text-amber-600' :
                'text-gray-400'
              }`}>
                {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`}
              </div>

              {member.profile_picture_url ? (
                <img
                  src={member.profile_picture_url}
                  alt={member.first_name}
                  className="w-8 h-8 rounded-full object-cover"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center text-xs font-bold text-teal-700">
                  {member.first_name[0]}
                </div>
              )}

              <div className="flex-1 min-w-0">
                <p className={`text-sm truncate ${rank <= 3 ? 'font-bold text-gray-900' : 'font-medium text-gray-700'}`}>
                  {member.first_name} {member.last_name}
                </p>
              </div>

              <div className="flex items-center gap-4 text-right shrink-0">
                <div>
                  <p className="text-lg font-bold text-orange-500">🔥 {current}</p>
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
