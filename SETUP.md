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

## Notes

- **Invite code**: `75HARD2026` — share this with your group members
- **Storage**: The schema creates `profile-pictures` and `progress-pictures` buckets automatically. If you get storage errors, create them manually in Supabase → Storage.
- **Streak calculations**: Streak recalculates automatically via a database trigger every time a log is saved.
- **Admin panel**: Available at `/admin` once you've set `is_admin = true` on your profile.
