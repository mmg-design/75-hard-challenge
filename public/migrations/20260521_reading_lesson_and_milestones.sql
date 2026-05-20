-- Run once in Supabase SQL Editor

-- Reading lesson (required when pages_read >= 10; visible on profiles only in the app)
alter table public.daily_logs
  add column if not exists reading_lesson text;

-- Dedupe Slack + in-app milestone notifications per user/day/metric
create table if not exists public.milestone_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  log_date date not null,
  milestone text not null,
  created_at timestamptz not null default now(),
  unique (user_id, log_date, milestone)
);

alter table public.milestone_events enable row level security;

create policy "Authenticated users can view milestone events"
  on public.milestone_events for select
  to authenticated
  using (true);

-- Only server (service role) inserts milestone_events via API
