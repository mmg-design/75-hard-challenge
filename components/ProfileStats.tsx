import type { Profile, Streak, DailyLog, ChallengeType } from '@/types'
import { isLogComplete, hasLoggedActivity } from '@/lib/utils'

interface Props {
  profile: Profile
  streak: Streak | null
  logs: DailyLog[]
  challengeType?: ChallengeType
}

export default function ProfileStats({ profile, streak, logs, challengeType = 'life' }: Props) {
  const activeLogs = logs.filter(hasLoggedActivity)
  const completedDays = activeLogs.filter(l => isLogComplete(l, challengeType)).length
  const totalLoggedDays = activeLogs.length
  const avgCompletionRate = totalLoggedDays > 0
    ? Math.round((completedDays / totalLoggedDays) * 100)
    : 0

  const stats = [
    { label: 'Current Streak', value: `${streak?.current_streak ?? 0}`, sub: 'days' },
    { label: 'Longest Streak', value: streak?.longest_streak ?? 0, sub: 'days' },
    { label: 'Days Completed', value: streak?.total_days_completed ?? 0, sub: 'of 75' },
    { label: 'Completion Rate', value: `${avgCompletionRate}%`, sub: 'avg' },
  ]

  return (
    <div className="glass rounded-3xl p-5">
      <div className="flex items-start gap-4 mb-5">
        {profile.profile_picture_url ? (
          <img
            src={profile.profile_picture_url}
            alt={profile.first_name}
            className="w-16 h-16 rounded-full object-cover border-2 border-black/[0.06]"
          />
        ) : (
          <div className="w-16 h-16 rounded-full bg-teal-100 flex items-center justify-center text-2xl font-bold text-teal-700">
            {profile.first_name[0]}
          </div>
        )}
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            {profile.first_name} {profile.last_name}
          </h2>
          {profile.bio && <p className="text-sm text-gray-500 mt-0.5">{profile.bio}</p>}
          <p className="text-xs text-gray-400 mt-1">{profile.timezone}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {stats.map(s => (
          <div key={s.label} className="glass-inset rounded-xl p-3 text-center">
            <p className="text-xl font-bold text-gray-900">{s.value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {profile.diet_guidelines && (
        <div className="mt-4 bg-teal-50 rounded-xl px-4 py-3 border border-teal-100">
          <p className="text-xs font-semibold text-teal-700 mb-1">Diet Guidelines</p>
          <p className="text-xs text-teal-800 leading-relaxed">{profile.diet_guidelines}</p>
        </div>
      )}
    </div>
  )
}
