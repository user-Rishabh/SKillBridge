-- SkillBridge: Stage 3 Voice Interview Sessions & Transcript Turns
-- Stores ONLY text transcripts (never audio). Safe to re-run.

create table if not exists public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  journey_id uuid references public.placement_journeys(id) on delete cascade,
  stage text not null default 'interview_technical_managerial',
  status text not null default 'active' check (status in ('active', 'completed', 'aborted', 'error')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer not null default 0,
  end_reason text
);

alter table public.interview_sessions
  add column if not exists journey_id uuid references public.placement_journeys(id) on delete cascade,
  add column if not exists stage text not null default 'interview_technical_managerial',
  add column if not exists status text not null default 'active',
  add column if not exists started_at timestamptz not null default now(),
  add column if not exists ended_at timestamptz,
  add column if not exists duration_seconds integer not null default 0,
  add column if not exists end_reason text;

create index if not exists interview_sessions_lookup_idx
  on public.interview_sessions (user_id, journey_id, stage, started_at desc);

alter table public.interview_sessions enable row level security;

drop policy if exists "Users can select own interview sessions" on public.interview_sessions;
create policy "Users can select own interview sessions"
  on public.interview_sessions for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own interview sessions" on public.interview_sessions;
create policy "Users can insert own interview sessions"
  on public.interview_sessions for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own interview sessions" on public.interview_sessions;
create policy "Users can update own interview sessions"
  on public.interview_sessions for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete own interview sessions" on public.interview_sessions;
create policy "Users can delete own interview sessions"
  on public.interview_sessions for delete using (auth.uid() = user_id);

create table if not exists public.interview_turns (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.interview_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  seq integer not null check (seq >= 1),
  speaker text not null check (speaker in ('interviewer', 'candidate')),
  text text not null,
  needs_review boolean default false,
  created_at timestamptz not null default now(),
  unique (session_id, seq)
);

alter table public.interview_turns
  add column if not exists needs_review boolean default false;

create index if not exists interview_turns_session_idx
  on public.interview_turns (session_id, user_id, seq asc);

alter table public.interview_turns enable row level security;

drop policy if exists "Users can select own interview turns" on public.interview_turns;
create policy "Users can select own interview turns"
  on public.interview_turns for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own interview turns" on public.interview_turns;
create policy "Users can insert own interview turns"
  on public.interview_turns for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own interview turns" on public.interview_turns;
create policy "Users can update own interview turns"
  on public.interview_turns for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete own interview turns" on public.interview_turns;
create policy "Users can delete own interview turns"
  on public.interview_turns for delete using (auth.uid() = user_id);

notify pgrst, 'reload schema';
