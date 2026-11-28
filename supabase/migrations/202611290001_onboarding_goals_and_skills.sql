-- SkillBridge Onboarding Schema & RLS Migration
-- Safe to run multiple times (uses IF NOT EXISTS and DROP POLICY IF EXISTS).

-- 1. Ensure profiles table exists and has every column written by auth & onboarding
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade
);

alter table public.profiles
  add column if not exists full_name text,
  add column if not exists college_name text,
  add column if not exists branch text,
  add column if not exists study_year text,
  add column if not exists target_role text,
  add column if not exists goal text,
  add column if not exists dream_job text,
  add column if not exists target_company_type text,
  add column if not exists placement_timeline text,
  add column if not exists weekly_prep_hours integer,
  add column if not exists onboarding_completed boolean not null default false,
  add column if not exists onboarding_completed_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

-- 2. RLS policies for profiles (logged-in user can read/insert/update own row)
alter table public.profiles enable row level security;

grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 3. Ensure user_skill_assessments table exists with all required columns
create table if not exists public.user_skill_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null,
  skill_name text not null,
  skill_group text not null check (skill_group in ('core', 'good_to_have')),
  level text not null check (level in ('Never heard of it', 'Beginner', 'Intermediate', 'Advanced')),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, role, skill_name)
);

alter table public.user_skill_assessments
  add column if not exists role text,
  add column if not exists skill_name text,
  add column if not exists skill_group text,
  add column if not exists level text,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists created_at timestamptz not null default now();

create index if not exists user_skill_assessments_user_role_idx
  on public.user_skill_assessments (user_id, role);

-- 4. RLS policies for user_skill_assessments
alter table public.user_skill_assessments enable row level security;

grant select, insert, update, delete on public.user_skill_assessments to authenticated;
grant all on public.user_skill_assessments to service_role;

drop policy if exists "Users can view their own skill assessments" on public.user_skill_assessments;
create policy "Users can view their own skill assessments"
  on public.user_skill_assessments for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own skill assessments" on public.user_skill_assessments;
create policy "Users can insert their own skill assessments"
  on public.user_skill_assessments for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own skill assessments" on public.user_skill_assessments;
create policy "Users can update their own skill assessments"
  on public.user_skill_assessments for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own skill assessments" on public.user_skill_assessments;
create policy "Users can delete their own skill assessments"
  on public.user_skill_assessments for delete to authenticated
  using (auth.uid() = user_id);

-- 5. Reload PostgREST schema cache so new columns are immediately visible
notify pgrst, 'reload schema';
