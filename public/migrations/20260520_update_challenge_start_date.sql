-- Correct challenge start date to May 16, 2026 (Day 1)
-- Run in Supabase SQL editor
update public.challenge_settings
set start_date = '2026-05-16',
    end_date   = '2026-07-29',
    updated_at = now();

-- Recalculate streaks for all active members with corrected start date
do $$
declare u uuid;
begin
  for u in select id from public.profiles where is_active = true loop
    perform public.recalculate_streak(u);
  end loop;
end;
$$;
