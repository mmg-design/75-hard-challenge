-- Enable live dashboard updates (run once in Supabase SQL Editor)
alter publication supabase_realtime add table public.daily_logs;
alter publication supabase_realtime add table public.streaks;
