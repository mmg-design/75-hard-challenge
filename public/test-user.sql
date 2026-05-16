-- =============================================
-- Add a sample test user (Jordan Smith)
-- Run this in Supabase SQL Editor
-- =============================================

-- Step 1: Create the auth user
INSERT INTO auth.users (
  id,
  instance_id,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  role,
  aud
) VALUES (
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'jordan@example.com',
  crypt('TestPass123!', gen_salt('bf')),
  now(),
  now(),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"first_name":"Jordan","last_name":"Smith"}'::jsonb,
  false,
  'authenticated',
  'authenticated'
) ON CONFLICT (id) DO NOTHING;

-- Step 2: Profile row (trigger may have already created it; upsert to be safe)
INSERT INTO public.profiles (id, email, first_name, last_name, timezone, is_active)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'jordan@example.com',
  'Jordan',
  'Smith',
  'America/New_York',
  true
) ON CONFLICT (id) DO UPDATE SET
  first_name = 'Jordan',
  last_name  = 'Smith';

-- Step 3: Add sample daily logs starting from challenge start date
-- (adjust dates as needed; these simulate a strong first week)
INSERT INTO public.daily_logs
  (user_id, log_date, diet_complete, outdoor_workout_complete, indoor_workout_complete, water_oz, pages_read, progress_picture_url)
VALUES
  ('00000000-0000-0000-0000-000000000001', '2026-05-19', true,  true,  true,  128, 12, null),
  ('00000000-0000-0000-0000-000000000001', '2026-05-20', true,  true,  true,  128, 15, null),
  ('00000000-0000-0000-0000-000000000001', '2026-05-21', true,  true,  false, 96,  10, null),
  ('00000000-0000-0000-0000-000000000001', '2026-05-22', true,  true,  true,  128, 20, null),
  ('00000000-0000-0000-0000-000000000001', '2026-05-23', false, true,  true,  112, 8,  null)
ON CONFLICT (user_id, log_date) DO NOTHING;
