-- Update challenge start date to May 20 (today = Day 1)
-- Run in Supabase SQL editor
update public.challenge_settings
set start_date = '2026-05-20',
    end_date   = '2026-08-02',
    updated_at = now();

-- Recalculate streaks for all active members with new start date
do $$
declare u uuid;
begin
  for u in select id from public.profiles where is_active = true loop
    perform public.recalculate_streak(u);
  end loop;
end;
$$;
