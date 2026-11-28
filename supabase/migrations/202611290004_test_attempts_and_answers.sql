-- SkillBridge: Topic test attempts and per-question answers
-- Safe to re-run (uses IF NOT EXISTS and DROP POLICY IF EXISTS).

create table if not exists public.test_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id text not null,
  total_questions integer not null check (total_questions > 0),
  correct_count integer not null check (correct_count >= 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz not null default now()
);

alter table public.test_attempts
  add column if not exists topic_id text,
  add column if not exists total_questions integer,
  add column if not exists correct_count integer,
  add column if not exists started_at timestamptz not null default now(),
  add column if not exists completed_at timestamptz not null default now();

create index if not exists test_attempts_user_topic_idx
  on public.test_attempts (user_id, topic_id, completed_at desc);

create table if not exists public.test_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.test_attempts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null,
  concept text not null,
  selected_option integer not null,
  is_correct boolean not null
);

alter table public.test_answers
  add column if not exists attempt_id uuid,
  add column if not exists user_id uuid,
  add column if not exists question_id text,
  add column if not exists concept text,
  add column if not exists selected_option integer,
  add column if not exists is_correct boolean;

create index if not exists test_answers_attempt_idx
  on public.test_answers (user_id, attempt_id);

create index if not exists test_answers_concept_idx
  on public.test_answers (user_id, concept);

-- RLS: users can select/insert/update only their own rows
alter table public.test_attempts enable row level security;
alter table public.test_answers enable row level security;

grant select, insert, update on public.test_attempts to authenticated;
grant select, insert, update on public.test_answers to authenticated;
grant all on public.test_attempts to service_role;
grant all on public.test_answers to service_role;

drop policy if exists "Users can view their own test attempts" on public.test_attempts;
create policy "Users can view their own test attempts"
  on public.test_attempts for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own test attempts" on public.test_attempts;
create policy "Users can insert their own test attempts"
  on public.test_attempts for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own test attempts" on public.test_attempts;
create policy "Users can update their own test attempts"
  on public.test_attempts for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can view their own test answers" on public.test_answers;
create policy "Users can view their own test answers"
  on public.test_answers for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own test answers" on public.test_answers;
create policy "Users can insert their own test answers"
  on public.test_answers for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.test_attempts ta
      where ta.id = attempt_id and ta.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update their own test answers" on public.test_answers;
create policy "Users can update their own test answers"
  on public.test_answers for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

notify pgrst, 'reload schema';
