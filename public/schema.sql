-- =============================================
-- 75 Hard Challenge – Supabase Schema
-- Run this in the Supabase SQL editor
-- =============================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- =============================================
-- TABLES
-- =============================================

create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  first_name text not null,
  last_name text not null,
  profile_picture_url text,
  bio text check (char_length(bio) <= 100),
  diet_guidelines text check (char_length(diet_guidelines) <= 500),
  timezone text not null default 'America/New_York',
  is_admin boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_logs (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  log_date date not null,
  diet_complete boolean not null default false,
  outdoor_workout_complete boolean not null default false,
  indoor_workout_complete boolean not null default false,
  water_oz integer not null default 0 check (water_oz >= 0 and water_oz <= 128),
  pages_read integer not null default 0 check (pages_read >= 0),
  reading_lesson text,
  progress_picture_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

create table if not exists public.streaks (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade unique,
  current_streak integer not null default 0,
  longest_streak integer not null default 0,
  total_days_completed integer not null default 0,
  last_logged_date date,
  updated_at timestamptz not null default now()
);

create table if not exists public.challenge_settings (
  id uuid primary key default uuid_generate_v4(),
  start_date date not null default '2026-05-19',
  end_date date not null default '2026-07-02',
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contract_signatures (
  id uuid primary key default uuid_generate_v4(),
  signer_name text not null,
  signed_at timestamptz not null default now()
);

create unique index if not exists contract_signatures_lower_name_idx
  on public.contract_signatures (lower(signer_name));

alter table public.contract_signatures enable row level security;

create policy "Anyone can view contract signatures"
  on public.contract_signatures for select
  using (true);

create policy "Anyone can sign the contract"
  on public.contract_signatures for insert
  with check (true);

create table if not exists public.audit_logs (
  id uuid primary key default uuid_generate_v4(),
  admin_id uuid not null references public.profiles(id),
  target_user_id uuid references public.profiles(id),
  action text not null,
  details jsonb,
  created_at timestamptz not null default now()
);

-- =============================================
-- CHALLENGE SETTINGS SEED
-- =============================================
insert into public.challenge_settings (start_date, end_date)
values ('2026-05-19', '2026-07-02')
on conflict do nothing;

-- =============================================
-- ROW LEVEL SECURITY
-- =============================================

alter table public.profiles enable row level security;
alter table public.daily_logs enable row level security;
alter table public.streaks enable row level security;
alter table public.challenge_settings enable row level security;
alter table public.audit_logs enable row level security;

-- profiles: everyone can read, only self can update (admin can update all)
create policy "Public profiles are viewable by all authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id or exists (
    select 1 from public.profiles where id = auth.uid() and is_admin = true
  ));

-- daily_logs: everyone can read, only self can insert/update (admin can do all)
create policy "Daily logs are viewable by all authenticated users"
  on public.daily_logs for select
  to authenticated
  using (true);

create policy "Users can insert their own logs"
  on public.daily_logs for insert
  to authenticated
  with check (auth.uid() = user_id or exists (
    select 1 from public.profiles where id = auth.uid() and is_admin = true
  ));

create policy "Users can update their own logs"
  on public.daily_logs for update
  to authenticated
  using (auth.uid() = user_id or exists (
    select 1 from public.profiles where id = auth.uid() and is_admin = true
  ));

-- streaks: everyone can read, system updates (via service role) or self
create policy "Streaks are viewable by all authenticated users"
  on public.streaks for select
  to authenticated
  using (true);

create policy "Users can upsert their own streaks"
  on public.streaks for insert
  to authenticated
  with check (auth.uid() = user_id or exists (
    select 1 from public.profiles where id = auth.uid() and is_admin = true
  ));

create policy "Users can update their own streaks"
  on public.streaks for update
  to authenticated
  using (auth.uid() = user_id or exists (
    select 1 from public.profiles where id = auth.uid() and is_admin = true
  ));

-- challenge_settings: everyone reads, only admin writes
create policy "Challenge settings are viewable by all authenticated users"
  on public.challenge_settings for select
  to authenticated
  using (true);

create policy "Only admins can modify challenge settings"
  on public.challenge_settings for all
  to authenticated
  using (exists (
    select 1 from public.profiles where id = auth.uid() and is_admin = true
  ));

-- audit_logs: admin only
create policy "Only admins can view audit logs"
  on public.audit_logs for select
  to authenticated
  using (exists (
    select 1 from public.profiles where id = auth.uid() and is_admin = true
  ));

create policy "Only admins can insert audit logs"
  on public.audit_logs for insert
  to authenticated
  with check (exists (
    select 1 from public.profiles where id = auth.uid() and is_admin = true
  ));

-- =============================================
-- STORAGE BUCKETS
-- =============================================
-- Run these in the Supabase dashboard → Storage → New bucket
-- Or uncomment and run via SQL:

-- Profile pictures bucket (public)
insert into storage.buckets (id, name, public)
values ('profile-pictures', 'profile-pictures', true)
on conflict do nothing;

-- Progress pictures bucket (public for easy URL sharing)
insert into storage.buckets (id, name, public)
values ('progress-pictures', 'progress-pictures', true)
on conflict do nothing;

-- Storage RLS: users can upload to their own folder
create policy "Users can upload their own profile picture"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'profile-pictures' and
    (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Profile pictures are publicly viewable"
  on storage.objects for select
  to public
  using (bucket_id = 'profile-pictures');

create policy "Users can upload their own progress pictures"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'progress-pictures' and
    (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Progress pictures are publicly viewable"
  on storage.objects for select
  to public
  using (bucket_id = 'progress-pictures');

-- =============================================
-- HELPER FUNCTION: recalculate streaks
-- =============================================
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
    v_start_date := '2026-05-19';
  end if;

  -- Count total completed days and find last logged date
  select
    count(*) filter (where
      diet_complete and outdoor_workout_complete and indoor_workout_complete
      and water_oz >= 64 and pages_read >= 10
      and reading_lesson is not null and trim(reading_lesson) <> '' and char_length(trim(reading_lesson)) >= 20
      and progress_picture_url is not null and trim(progress_picture_url) <> ''
    ),
    max(log_date) filter (where
      diet_complete or outdoor_workout_complete or indoor_workout_complete
      or water_oz > 0 or pages_read > 0
      or (progress_picture_url is not null and trim(progress_picture_url) <> '')
    )
  into v_total_completed, v_last_logged
  from public.daily_logs
  where user_id = p_user_id and log_date >= v_start_date;

  -- Calculate current streak (working backwards from today)
  v_check_date := v_today;
  loop
    exit when v_check_date < v_start_date;
    select
      diet_complete and outdoor_workout_complete and indoor_workout_complete
      and water_oz >= 64 and pages_read >= 10
      and reading_lesson is not null and trim(reading_lesson) <> '' and char_length(trim(reading_lesson)) >= 20
      and progress_picture_url is not null and trim(progress_picture_url) <> ''
    into v_log_complete
    from public.daily_logs
    where user_id = p_user_id and log_date = v_check_date;

    if v_log_complete is null or not v_log_complete then
      -- Allow gap for today (user may not have logged yet)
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
        diet_complete and outdoor_workout_complete and indoor_workout_complete
        and water_oz >= 64 and pages_read >= 10
        and reading_lesson is not null and trim(reading_lesson) <> '' and char_length(trim(reading_lesson)) >= 20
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

-- =============================================
-- TRIGGER: auto-recalc streak on log insert/update
-- =============================================
create or replace function public.trigger_recalculate_streak()
returns trigger
language plpgsql
security definer
as $$
begin
  perform public.recalculate_streak(NEW.user_id);
  return NEW;
end;
$$;

create trigger on_daily_log_change
  after insert or update on public.daily_logs
  for each row execute procedure public.trigger_recalculate_streak();

-- =============================================
-- TRIGGER: auto-create profile row on signup
-- =============================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, first_name, last_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'first_name', ''),
    coalesce(new.raw_user_meta_data->>'last_name', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
