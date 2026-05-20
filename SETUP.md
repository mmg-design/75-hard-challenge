# 75 Hard Challenge App — Setup Guide

## 1. Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Note your **Project URL** and **Anon Key** (Settings → API)

## 2. Configure Environment Variables

```bash
cp .env.local.example .env.local
```

Open `.env.local` and fill in your values:
```
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

## 3. Run the Database Schema

1. Open your Supabase project → SQL Editor
2. Copy and paste the contents of `public/schema.sql`
3. Click **Run**

This creates all tables, RLS policies, storage buckets, triggers, and the streak calculation function.

## 4. Set Yourself as Admin

After you sign up with your account:

1. Go to Supabase → Table Editor → `profiles`
2. Find your row
3. Set `is_admin = true`

Or run this SQL (replace with your email):
```sql
UPDATE profiles SET is_admin = true WHERE email = 'andy@mmgdesign.net';
```

## 5. Run the App Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## 6. Deploy to Vercel

```bash
npm install -g vercel
vercel
```

Or connect your GitHub repo to Vercel and it will deploy automatically. Add the env vars in Vercel's project settings (Settings → Environment Variables).

## 7. Configure Supabase Auth

In Supabase → Authentication → URL Configuration:
- **Site URL**: your Vercel deployment URL (e.g., `https://75hard.vercel.app`)
- **Redirect URLs**: add your Vercel URL + `/auth/callback`

## 8. Slack daily recap (Vercel Cron)

In **Vercel → Project → Settings → Environment Variables**, add (Production):

| Variable | Purpose |
|----------|---------|
| `SLACK_WEBHOOK_URL` | Incoming webhook from Slack |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (Settings → API in Supabase) |
| `CRON_SECRET` | Random string; Vercel Cron sends it as `Authorization: Bearer …` |

`vercel.json` runs `/api/daily-recap` daily at **7:00 UTC** (~midnight Mountain Time). After deploy, test manually:

```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" "https://YOUR-APP.vercel.app/api/daily-recap"
```

Or send a test ping to Slack only:

```bash
curl "https://YOUR-APP.vercel.app/api/daily-recap?msg=75+Hard+test+from+Cursor"
```

## 9. Reading lessons + live milestone alerts (one-time)

Run `public/migrations/20260521_reading_lesson_and_milestones.sql` in the Supabase SQL Editor.

Then re-run the streak fix block from `public/migrations/20260520_fix_streak_water_goal.sql` (or the updated `recalculate_streak` in `public/schema.sql`) so “complete day” includes a saved reading lesson when pages ≥ 10.

Requires Vercel env vars: `SLACK_WEBHOOK_URL`, `SUPABASE_SERVICE_ROLE_KEY` (same as daily recap).

## 10. Fix streak math (one-time, if the app was already live)

If streaks look wrong (water goal mismatch), run `public/migrations/20260520_fix_streak_water_goal.sql` in the Supabase SQL Editor. It aligns “complete day” with the app (64 oz water + progress photo) and recalculates everyone.

## 11. Supabase Realtime (recommended)

In Supabase → **Database → Publications**, ensure `supabase_realtime` includes `daily_logs` and `streaks`. The dashboard also polls every 30 seconds as a fallback.

## Notes

- **Invite code**: `75HARD2026` — share this with your group members
- **Storage**: The schema creates `profile-pictures` and `progress-pictures` buckets automatically. If you get storage errors, create them manually in Supabase → Storage.
- **Streak calculations**: Streak recalculates automatically via a database trigger every time a log is saved.
- **Admin panel**: Available at `/admin` once you've set `is_admin = true` on your profile.
