-- SkillBridge: Stage 2 Foundation Test Attempts & Answers
-- Safe to re-run (IF NOT EXISTS, DROP POLICY IF EXISTS).

create table if not exists public.foundation_attempts (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references public.placement_journeys(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  question_ids jsonb not null default '{}'::jsonb,
  current_section text not null,
  section_started_at timestamptz not null default now(),
  section_ends_at timestamptz not null,
  started_at timestamptz not null default now(),
  submitted_at timestamptz
);

create index if not exists foundation_attempts_lookup_idx
  on public.foundation_attempts (journey_id, user_id, status, started_at desc);

alter table public.foundation_attempts enable row level security;

drop policy if exists "Users can select own foundation attempts" on public.foundation_attempts;
create policy "Users can select own foundation attempts"
  on public.foundation_attempts for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own foundation attempts" on public.foundation_attempts;
create policy "Users can insert own foundation attempts"
  on public.foundation_attempts for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own foundation attempts" on public.foundation_attempts;
create policy "Users can update own foundation attempts"
  on public.foundation_attempts for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete own foundation attempts" on public.foundation_attempts;
create policy "Users can delete own foundation attempts"
  on public.foundation_attempts for delete using (auth.uid() = user_id);

create table if not exists public.foundation_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.foundation_attempts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null,
  section text not null,
  selected_option integer check (selected_option is null or (selected_option >= 0 and selected_option <= 3)),
  marked_for_review boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);

create index if not exists foundation_answers_attempt_idx
  on public.foundation_answers (attempt_id, user_id, section);

alter table public.foundation_answers enable row level security;

drop policy if exists "Users can select own foundation answers" on public.foundation_answers;
create policy "Users can select own foundation answers"
  on public.foundation_answers for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own foundation answers" on public.foundation_answers;
create policy "Users can insert own foundation answers"
  on public.foundation_answers for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own foundation answers" on public.foundation_answers;
create policy "Users can update own foundation answers"
  on public.foundation_answers for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete own foundation answers" on public.foundation_answers;
create policy "Users can delete own foundation answers"
  on public.foundation_answers for delete using (auth.uid() = user_id);

notify pgrst, 'reload schema';
