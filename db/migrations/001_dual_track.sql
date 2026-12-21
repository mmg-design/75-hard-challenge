-- 001: Dual-track (Life + Business) support, outreach breakdown, per-track streaks.
-- Safe to re-run. Apply in the Supabase SQL editor.

-- daily_logs: one row per user, date AND track
alter table public.daily_logs add column if not exists challenge_type text not null default 'life';
alter table public.daily_logs add column if not exists outreach_count integer not null default 0;
alter table public.daily_logs add column if not exists outreach_details jsonb not null default '{}'::jsonb;
alter table public.daily_logs add column if not exists reading_lesson text;
alter table public.daily_logs drop constraint if exists daily_logs_challenge_type_check;
alter table public.daily_logs add constraint daily_logs_challenge_type_check check (challenge_type in ('life','business'));
alter table public.daily_logs drop constraint if exists daily_logs_user_id_log_date_key;
drop index if exists public.daily_logs_user_id_log_date_key;
alter table public.daily_logs drop constraint if exists daily_logs_user_date_type_key;
alter table public.daily_logs add constraint daily_logs_user_date_type_key unique (user_id, log_date, challenge_type);

-- streaks: one row per user AND track
alter table public.streaks add column if not exists challenge_type text not null default 'life';
alter table public.streaks drop constraint if exists streaks_challenge_type_check;
alter table public.streaks add constraint streaks_challenge_type_check check (challenge_type in ('life','business'));
alter table public.streaks drop constraint if exists streaks_user_id_key;
drop index if exists public.streaks_user_id_key;
alter table public.streaks drop constraint if exists streaks_user_type_key;
alter table public.streaks add constraint streaks_user_type_key unique (user_id, challenge_type);

-- challenge window: Dec 22, 2026 through Mar 6, 2027 (75 days)
update public.challenge_settings set start_date = '2026-12-22', end_date = '2027-03-06';

-- streak calculation for both tracks, in the member's own timezone
create or replace function public.recalculate_streak(p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_start date; v_tz text; v_today date; t text;
  v_long int; v_total int; v_last date; v_run int; v_prev date; v_cur int; r record;
begin
  select start_date into v_start from challenge_settings order by created_at desc limit 1;
  if v_start is null then v_start := '2026-12-22'; end if;
  select coalesce(timezone, 'America/Denver') into v_tz from profiles where id = p_user_id;
  v_today := (now() at time zone coalesce(v_tz, 'America/Denver'))::date;
  foreach t in array array['life','business'] loop
    v_long := 0; v_total := 0; v_last := null; v_run := 0; v_prev := null;
    for r in
      select log_date,
        case when challenge_type = 'business'
          then outreach_count >= 100
          else (diet_complete and outdoor_workout_complete and water_oz >= 64 and pages_read >= 10 and coalesce(trim(progress_picture_url), '') <> '')
        end as complete,
        (diet_complete or outdoor_workout_complete or water_oz > 0 or pages_read > 0 or outreach_count > 0 or coalesce(trim(progress_picture_url), '') <> '') as active
      from daily_logs
      where user_id = p_user_id and challenge_type = t and log_date >= v_start
      order by log_date asc
    loop
      if r.active then v_last := r.log_date; end if;
      if r.complete then
        v_total := v_total + 1;
        if v_prev is not null and r.log_date = v_prev + 1 then v_run := v_run + 1; else v_run := 1; end if;
        v_prev := r.log_date;
        if v_run > v_long then v_long := v_run; end if;
      elsif r.log_date <> v_today then
        v_run := 0; v_prev := null;
      end if;
    end loop;
    if v_prev is not null and v_prev >= v_today - 1 then v_cur := v_run; else v_cur := 0; end if;
    insert into streaks (user_id, challenge_type, current_streak, longest_streak, total_days_completed, last_logged_date, updated_at)
    values (p_user_id, t, v_cur, v_long, v_total, v_last, now())
    on conflict (user_id, challenge_type) do update set
      current_streak = excluded.current_streak, longest_streak = excluded.longest_streak,
      total_days_completed = excluded.total_days_completed, last_logged_date = excluded.last_logged_date,
      updated_at = excluded.updated_at;
  end loop;
end;
$$;
