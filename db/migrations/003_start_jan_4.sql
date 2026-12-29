-- 003: Challenge moves to Monday 2027-01-04, ending Friday 2027-03-19 (75 days).
-- Clears pre-start activity and signatures (the agreement dates changed). Accounts are kept.
update public.challenge_settings set start_date = '2027-01-04', end_date = '2027-03-19';
delete from public.daily_logs;
delete from public.streaks;
delete from public.milestone_events;
delete from public.contract_signatures;
