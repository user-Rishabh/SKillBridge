-- Post-login onboarding schema for SkillBridge
-- Stores student placement goals and per-skill self-assessment ratings.

-- 1. Extend profiles table with placement goal fields and onboarding flag
alter table public.profiles
  add column if not exists full_name text,
  add column if not exists college_name text,
  add column if not exists branch text,
  add column if not exists study_year text,
  add column if not exists target_role text,
  add column if not exists target_company_type text,
  add column if not exists placement_timeline text,
  add column if not exists weekly_prep_hours integer,
  add column if not exists onboarding_completed boolean not null default false,
  add column if not exists onboarding_completed_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

-- 2. Create user_skill_assessments table for Step 3 ratings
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

create index if not exists user_skill_assessments_user_role_idx
  on public.user_skill_assessments (user_id, role);

-- 3. Row Level Security for user_skill_assessments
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
