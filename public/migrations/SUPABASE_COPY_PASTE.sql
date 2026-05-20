-- ============================================================
-- 75 Hard — paste ALL of this into Supabase SQL Editor → Run
-- Safe to run more than once (uses IF NOT EXISTS / OR REPLACE)
-- ============================================================

-- 1) Reading lesson column (optional; shown on profiles only in the app)
alter table public.daily_logs
  add column if not exists reading_lesson text;

-- 2) One Slack alert per person per day per tracking metric
create table if not exists public.milestone_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  log_date date not null,
  milestone text not null,
  created_at timestamptz not null default now(),
  unique (user_id, log_date, milestone)
);

alter table public.milestone_events enable row level security;

drop policy if exists "Authenticated users can view milestone events" on public.milestone_events;
create policy "Authenticated users can view milestone events"
  on public.milestone_events for select
  to authenticated
  using (true);

-- 3) Streak math: 64 oz water, 10 pages, photo — lesson NOT required for "complete day"
create or replace function public.recalculate_streak(p_user_id uuid)
returns void
language plpgsql
security definer
as $$
declare
  v_start_date date;
  v_today date := current_date;
  v_current_streak integer := 0;
  v_longest_streak integer := 0;
  v_total_completed integer := 0;
  v_last_logged date;
  v_check_date date;
  v_log_complete boolean;
  r record;
begin
  select start_date into v_start_date from public.challenge_settings limit 1;
  if v_start_date is null then
    v_start_date := '2026-05-19';
  end if;

  select
    count(*) filter (where
      diet_complete and outdoor_workout_complete and indoor_workout_complete
      and water_oz >= 64 and pages_read >= 10
      and progress_picture_url is not null and trim(progress_picture_url) <> ''
    ),
    max(log_date) filter (where
      diet_complete or outdoor_workout_complete or indoor_workout_complete
      or water_oz > 0 or pages_read > 0
      or (progress_picture_url is not null and trim(progress_picture_url) <> '')
      or (reading_lesson is not null and trim(reading_lesson) <> '')
    )
  into v_total_completed, v_last_logged
  from public.daily_logs
  where user_id = p_user_id and log_date >= v_start_date;

  v_check_date := v_today;
  loop
    exit when v_check_date < v_start_date;
    select
      diet_complete and outdoor_workout_complete and indoor_workout_complete
      and water_oz >= 64 and pages_read >= 10
      and progress_picture_url is not null and trim(progress_picture_url) <> ''
    into v_log_complete
    from public.daily_logs
    where user_id = p_user_id and log_date = v_check_date;

    if v_log_complete is null or not v_log_complete then
      if v_check_date = v_today then
        v_check_date := v_check_date - 1;
        continue;
      end if;
      exit;
    end if;
    v_current_streak := v_current_streak + 1;
    v_check_date := v_check_date - 1;
  end loop;

  declare
    v_run integer := 0;
    v_prev_date date := null;
  begin
    for r in
      select log_date,
        diet_complete and outdoor_workout_complete and indoor_workout_complete
        and water_oz >= 64 and pages_read >= 10
        and progress_picture_url is not null and trim(progress_picture_url) <> '' as complete
      from public.daily_logs
      where user_id = p_user_id and log_date >= v_start_date
      order by log_date asc
    loop
      if r.complete then
        if v_prev_date is null or r.log_date = v_prev_date + 1 then
          v_run := v_run + 1;
        else
          v_run := 1;
        end if;
        if v_run > v_longest_streak then
          v_longest_streak := v_run;
        end if;
        v_prev_date := r.log_date;
      else
        v_run := 0;
        v_prev_date := null;
      end if;
    end loop;
  end;

  insert into public.streaks (user_id, current_streak, longest_streak, total_days_completed, last_logged_date, updated_at)
  values (p_user_id, v_current_streak, v_longest_streak, v_total_completed, v_last_logged, now())
  on conflict (user_id) do update set
    current_streak = excluded.current_streak,
    longest_streak = excluded.longest_streak,
    total_days_completed = excluded.total_days_completed,
    last_logged_date = excluded.last_logged_date,
    updated_at = excluded.updated_at;
end;
$$;

-- 4) Recalculate streaks for all active members
do $$
declare u uuid;
begin
  for u in select id from public.profiles where is_active = true loop
    perform public.recalculate_streak(u);
  end loop;
end;
$$;

-- 5) Realtime for live dashboard (skip if you already ran this)
do $$
begin
  alter publication supabase_realtime add table public.daily_logs;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.streaks;
exception when duplicate_object then null;
end $$;
