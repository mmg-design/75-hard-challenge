# 75 Hard Mastermind App – Claude Code Prompt (FINAL)

## Project Overview

Build a mobile-first web app for a mastermind group running a 75-day challenge. Each member creates a profile, logs daily progress against 5 metrics, and views a centralized dashboard showing everyone's progress in real time (page refresh is fine, no WebSocket needed). The app is fully gamified with streak tracking and a GitHub-style contribution garden. All data is 100% visible to all members. You (Andy) are the only admin.

**Tech Stack**: Next.js + Supabase. Deploy to Vercel. Use Supabase Storage for image uploads (cost-effective and reliable).

**Challenge Dates**: Start Monday, May 19, 2026. End 75 days later (July 2, 2026).

---

## Core Features

### 1. Authentication & User Management

- Email/password signup and login via Supabase Auth
- **Invite code**: Use a single static code that all members use to sign up. The code is: `75HARD2026` (you can change this; just let me know)
- Members can only sign up with the correct invite code. Once they enter it, they're immediately added to the group.
- **Profile picture is required** on signup before they can proceed to the dashboard (don't let them skip it)
- Admin designation: You are the only admin. Your user_id will be hardcoded as the admin in the database or set manually post-launch.
- No auth walls on the dashboard view—once logged in, all data is visible to all members

### 2. Profile Creation & Management

Each user creates a profile on first signup containing:
- First and last name (required)
- **Profile picture (required; upload to Supabase Storage)**
- Bio or tagline (optional; 100 chars max)
- Timezone (dropdown; used for dashboard sorting and streak calculations)

Profiles are displayed on the dashboard with their picture, name, and current stats.

### 3. The Daily Log (Mobile-First Form)

Each user can log progress once per day. The form is clean, minimal, and takes <60 seconds to complete:

**Dietary Compliance**
- Single checkbox: "I followed my diet today (no cheats, no alcohol)"
- No additional input needed

**Workouts** (required: both must be completed)
- Checkbox 1: "Outdoor 45-minute workout completed"
- Checkbox 2: "Indoor 45-minute workout completed"
- Note: The app doesn't validate timing (3-hour separation)—that's the user's responsibility

**Water Intake**
- Visual slider (0 to 128 oz / 0 to 100%)
- Default daily goal: 128 oz (1 gallon)
- Real-time percentage display as they slide
- Label: "Water: 64/128 oz (50%)"

**Reading**
- Numeric input field: "Pages read today"
- Goal: 10 pages
- Display: "10/10 pages" or "Reading: 8/10 pages"
- Accept any number (allows flexibility for different book sizes)

**Progress Picture**
- Single file upload (JPG/PNG only, max 5MB)
- Uploaded to Supabase Storage in a folder structure: `/progress_pictures/{user_id}/{date}.jpg`
- Required to complete the daily log (cannot submit without it)
- Display a preview after upload

**Submit Button**
- "Log Today's Progress" (disabled until all fields are filled, picture is uploaded)
- On submit, create a record in the `daily_logs` table with timestamp
- Show success confirmation: "Great work! Check the dashboard to see how the group is doing."

### 4. The Dashboard (Gamified Central View)

This is where the magic happens. Design it for mobile first, but it's clean on desktop too.

**Header**
- Challenge title: "75 Hard Challenge"
- Start date: May 19, 2026 | Days remaining (calculated automatically)
- Global stats: "Day X of 75" | "X members active"

**Member Progress Cards** (Primary Content)
- Display one card per member, sorted by:
  - Current streak (highest first)
  - Fallback: alphabetical if streaks are tied
- Each card shows:
  - Profile picture (small, circular)
  - Name
  - Current streak (bold, large) | "🔥 23 days"
  - Days completed out of 75 (progress bar or percentage)
  - Yesterday's completion status (checkmark or "—") to show momentum
  - Quick stat line: "4/5 metrics" (if they logged but didn't complete all 5 metrics that day)

- On tap, expand the card to show detailed breakdowns for today and the last 7 days:
  - Diet ✓/✗
  - Outdoor workout ✓/✗
  - Indoor workout ✓/✗
  - Water: X/128 oz
  - Reading: X/10 pages
  - Progress picture: thumbnail (tap to open full gallery)

**GitHub-Style Contribution Garden**
- Below the member cards, display a contribution grid (like GitHub's activity graph)
- X-axis: weeks (7 columns per row, rolling)
- Y-axis: days (rows from May 19 to today)
- Each cell is a small square, colored by completion:
  - Green (dark): All 5 metrics completed
  - Green (light): 3-4 metrics completed
  - Yellow: 1-2 metrics completed
  - Gray: 0 metrics completed (day skipped or not yet logged)
- Hover/tap to show the date and what was logged
- Limit the garden to the last 12 weeks to keep it compact

**Streaks Leaderboard** (Below the Garden)
- Sort all members by current streak
- Show: Rank | Name | Current Streak | Longest Streak | Total Days Completed
- Bold the top 3

**Data Accuracy Note**
- All stats update on page refresh (no WebSocket required)
- Timestamps are in UTC; streak calculations respect the user's timezone

### 5. Personal Profile & History

Each user has a personal profile page showing:
- Their profile picture and bio
- Stats summary: current streak, longest streak, total days completed, average completion rate
- A filterable gallery of all their progress pictures (chronological, newest first)
- Option to download a picture (for their own records)

### 6. Admin Panel

Admin-only view (you only). Accessible from a menu. You can:
- View all users and their status (active, inactive, or completed)
- Set or change the challenge start date (this updates all streak calculations immediately)
- Manually log a day for a member (if they forgot to log and ask you to do it)
- Edit any member's profile (name, picture, timezone)
- Deactivate a member (they stay in the database but are hidden from the dashboard unless reactivated)
- View audit logs of who changed what (basic: who, what field, when)

---

## Data Models (Supabase Schema)

### `users` table
```
id (UUID, PK)
email (string, unique)
password_hash (string)
first_name (string)
last_name (string)
profile_picture_url (string)
bio (string, nullable)
timezone (string, default 'UTC')
is_admin (boolean, default false)
is_active (boolean, default true)
created_at (timestamp)
updated_at (timestamp)
```

### `daily_logs` table
```
id (UUID, PK)
user_id (UUID, FK to users)
log_date (date)
diet_complete (boolean)
outdoor_workout_complete (boolean)
indoor_workout_complete (boolean)
water_oz (integer, 0-128)
pages_read (integer, 0+)
progress_picture_url (string)
created_at (timestamp)
updated_at (timestamp)
unique constraint: (user_id, log_date)
```

### `streaks` table (Cached for performance)
```
id (UUID, PK)
user_id (UUID, FK to users)
current_streak (integer)
longest_streak (integer)
total_days_completed (integer)
last_logged_date (date)
updated_at (timestamp)
```

### `challenge_settings` table
```
id (UUID, PK)
start_date (date, default '2026-05-19')
end_date (date, default '2026-07-02')
created_by (UUID, FK to users)
created_at (timestamp)
updated_at (timestamp)
```

---

## Design & UX Guidelines

**Mobile First**
- Single-column layout on mobile
- Cards stack vertically
- Touch-friendly buttons (min 44px height)
- Large, readable text
- Progress bars are wide and tappable

**Desktop**
- Two-column or grid layout for member cards
- Contribution garden is full-width and readable
- Leaderboard is side-by-side with the garden
- No horizontal scrolling

**Color Palette** (Use MMG Studio brand if it fits; otherwise, keep it simple)
- Success/completion: Green (#25AEAE or similar teal)
- Partial: Yellow/amber
- Skipped/Gray: Light gray
- Streaks: Fire emoji (🔥) + bold number
- Background: Clean white or very light gray

**Gamification Elements**
- Streak counter is always visible and prominent (large, bold)
- Fire emoji next to streaks
- Contribution garden is visual and satisfying
- Completion percentage on member cards
- Leaderboard with rank positions
- Small animations on submission (success checkmark, brief celebration)
- Badges (optional, but nice to have): First to complete, highest streak this week, most consistent (fewest zero days)

---

## Technical Requirements

**Frontend**
- Next.js 14+ (App Router)
- TypeScript
- Tailwind CSS for styling
- SWR or React Query for data fetching
- Mobile-responsive from the start

**Backend**
- Supabase Auth for authentication
- Supabase Postgres for all data
- Supabase Storage for image uploads
- Row-level security (RLS) policies:
  - Users can only edit their own profile and logs
  - Users can only upload their own pictures
  - All users can read all other users' data (100% transparency)
  - Only the admin (you) can edit any user's data or access the admin panel

**Image Handling**
- Supabase Storage, folder: `/progress_pictures/{user_id}/`
- Filenames: `{date}.jpg` (e.g., `2026-05-15.jpg`)
- Validation: Max 5MB, JPG/PNG only
- Generate signed URLs for display (10-hour expiry is fine)

**Deployment**
- Deploy to Vercel (integrates seamlessly with Next.js)
- Environment variables: Supabase URL, Supabase Anon Key
- Database migrations: Supabase CLI or run SQL directly in the dashboard

---

## MVP Scope (What Needs to Ship First)

1. Auth: signup with static invite code, login
2. Profile creation (picture required)
3. Daily log form (all 5 metrics)
4. Dashboard with member cards and streaks
5. Contribution garden (GitHub-style)
6. Leaderboard
7. Personal progress gallery
8. Admin panel (you only; set start date, view members, manually log days)
9. Mobile responsiveness

Nice-to-haves for v2:
- Badges and achievements
- Notifications (email or push)
- Photo comments or celebration reactions
- Weekly/monthly summaries
- Export data as CSV

---

## Specific Build Details

**Invite Code**: `75HARD2026` (static; all members use the same code)

**Start Date**: Monday, May 19, 2026

**End Date**: July 2, 2026 (75 days later)

**Admin**: Only you (Andy). Set your user account as admin post-signup, or I can seed it in the initial database setup.

**Profile Pictures**: Required on signup. Don't allow users to skip or defer this step.

---

## Files Claude Code Should Create

- `/app/layout.tsx` – Root layout
- `/app/(auth)/login.tsx` – Login page
- `/app/(auth)/signup.tsx` – Signup page (with invite code validation and profile picture upload)
- `/app/(dashboard)/page.tsx` – Main dashboard
- `/app/(dashboard)/profile/[id].tsx` – Individual profile view
- `/app/(dashboard)/my-profile.tsx` – Current user's profile
- `/app/(dashboard)/log-progress.tsx` – Daily log form
- `/app/admin/page.tsx` – Admin panel
- `/lib/supabase.ts` – Supabase client setup
- `/lib/auth.ts` – Auth utilities
- `/lib/db.ts` – Database query helpers
- `/components/DailyLogForm.tsx` – Reusable form component
- `/components/MemberCard.tsx` – Member card component
- `/components/ContributionGarden.tsx` – Contribution garden
- `/components/Leaderboard.tsx` – Leaderboard component
- `/public/schema.sql` – Supabase schema (reference)

---

## Tone & Approach

Build this lean and fast. No over-engineering. The goal is a clean, fast, mobile-first app that makes the group feel connected and motivated. Use Supabase defaults where they make sense. Keep animations light and snappy. Make completion feel rewarding.

When in doubt, ask about specific feature details (like badge designs or exact color values), but don't get stuck—build what makes sense and let me refine it once it's live.

---

**You're ready. Paste this into Claude Code and let it rip.**
