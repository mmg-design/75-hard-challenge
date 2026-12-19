-- =============================================
-- Migration v2: Dual challenge tracks + new start date
-- Run in Supabase SQL Editor
-- =============================================

-- 1. Add challenge_type and outreach_count to daily_logs
alter table public.daily_logs
  add column if not exists challenge_type text not null default 'life'
    check (challenge_type in ('life', 'business')),
  add column if not exists outreach_count integer not null default 0;

-- 2. Drop old unique constraint (user_id, log_date) and create new one
alter table public.daily_logs drop constraint if exists daily_logs_user_id_log_date_key;
alter table public.daily_logs drop constraint if exists daily_logs_user_id_log_date_challenge_type_key;
alter table public.daily_logs
  add constraint daily_logs_user_id_log_date_challenge_type_key
  unique (user_id, log_date, challenge_type);

-- 3. Reset all challenge data
truncate public.daily_logs restart identity cascade;
truncate public.streaks restart identity cascade;

-- 4. Update challenge start/end date to June 1, 2027
update public.challenge_settings
set
  start_date = '2027-06-01',
  end_date = '2027-08-14',
  updated_at = now();

-- If no row exists yet, insert one
insert into public.challenge_settings (start_date, end_date)
select '2027-06-01', '2027-08-14'
where not exists (select 1 from public.challenge_settings);

-- 5. Update recalculate_streak function: life track only needs 1 workout (outdoor)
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
  -- Get challenge start date
  select start_date into v_start_date from public.challenge_settings limit 1;
  if v_start_date is null then
    v_start_date := '2027-06-01';
  end if;

  -- Count total completed days (life track only: diet + outdoor + water + pages + picture)
  select
    count(*) filter (where
      diet_complete and outdoor_workout_complete
      and water_oz >= 64 and pages_read >= 10
      and progress_picture_url is not null and trim(progress_picture_url) <> ''
    ),
    max(log_date) filter (where
      diet_complete or outdoor_workout_complete
      or water_oz > 0 or pages_read > 0
      or (progress_picture_url is not null and trim(progress_picture_url) <> '')
    )
  into v_total_completed, v_last_logged
  from public.daily_logs
  where user_id = p_user_id and log_date >= v_start_date and challenge_type = 'life';

  -- Calculate current streak (working backwards from today)
  v_check_date := v_today;
  loop
    exit when v_check_date < v_start_date;
    select
      diet_complete and outdoor_workout_complete
      and water_oz >= 64 and pages_read >= 10
      and progress_picture_url is not null and trim(progress_picture_url) <> ''
    into v_log_complete
    from public.daily_logs
    where user_id = p_user_id and log_date = v_check_date and challenge_type = 'life';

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

  -- Calculate longest streak
  declare
    v_run integer := 0;
    v_prev_date date := null;
  begin
    for r in
      select log_date,
        diet_complete and outdoor_workout_complete
        and water_oz >= 64 and pages_read >= 10
        and progress_picture_url is not null and trim(progress_picture_url) <> '' as complete
      from public.daily_logs
      where user_id = p_user_id and log_date >= v_start_date and challenge_type = 'life'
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

  -- Upsert streaks table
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
