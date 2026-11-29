-- SkillBridge: Placement Journeys, Stage Results & Resume Profiles
-- Safe to re-run (IF NOT EXISTS, DROP POLICY IF EXISTS).

create table if not exists public.placement_journeys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company_slug text not null,
  track text not null,
  status text not null default 'in_progress',
  current_stage text not null default 'resume',
  created_at timestamptz not null default now(),
  unique (user_id, company_slug, track)
);

create index if not exists placement_journeys_user_idx
  on public.placement_journeys (user_id, company_slug, track);

alter table public.placement_journeys enable row level security;

drop policy if exists "Users can select own placement journeys" on public.placement_journeys;
create policy "Users can select own placement journeys"
  on public.placement_journeys
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own placement journeys" on public.placement_journeys;
create policy "Users can insert own placement journeys"
  on public.placement_journeys
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own placement journeys" on public.placement_journeys;
create policy "Users can update own placement journeys"
  on public.placement_journeys
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own placement journeys" on public.placement_journeys;
create policy "Users can delete own placement journeys"
  on public.placement_journeys
  for delete
  using (auth.uid() = user_id);

-- ── Stage Results ────────────────────────────────────────────
create table if not exists public.journey_stage_results (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references public.placement_journeys(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  stage text not null,
  attempt_no integer not null check (attempt_no >= 1),
  score integer not null check (score >= 0 and score <= 100),
  passed boolean not null default false,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists journey_stage_results_lookup_idx
  on public.journey_stage_results (journey_id, user_id, stage, attempt_no desc);

alter table public.journey_stage_results enable row level security;

drop policy if exists "Users can select own journey stage results" on public.journey_stage_results;
create policy "Users can select own journey stage results"
  on public.journey_stage_results
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own journey stage results" on public.journey_stage_results;
create policy "Users can insert own journey stage results"
  on public.journey_stage_results
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own journey stage results" on public.journey_stage_results;
create policy "Users can update own journey stage results"
  on public.journey_stage_results
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own journey stage results" on public.journey_stage_results;
create policy "Users can delete own journey stage results"
  on public.journey_stage_results
  for delete
  using (auth.uid() = user_id);

-- ── Resume Profiles ──────────────────────────────────────────
create table if not exists public.resume_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  extracted_text text not null default '',
  parsed jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.resume_profiles enable row level security;

drop policy if exists "Users can select own resume profile" on public.resume_profiles;
create policy "Users can select own resume profile"
  on public.resume_profiles
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own resume profile" on public.resume_profiles;
create policy "Users can insert own resume profile"
  on public.resume_profiles
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own resume profile" on public.resume_profiles;
create policy "Users can update own resume profile"
  on public.resume_profiles
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own resume profile" on public.resume_profiles;
create policy "Users can delete own resume profile"
  on public.resume_profiles
  for delete
  using (auth.uid() = user_id);

notify pgrst, 'reload schema';
