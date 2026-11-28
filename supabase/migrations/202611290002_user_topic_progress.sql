-- SkillBridge: Per-user topic mastery progress
-- Safe to re-run (uses IF NOT EXISTS and DROP POLICY IF EXISTS).

create table if not exists public.user_topic_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id text not null,
  status text not null default 'Not started' check (status in ('Not started', 'Learning', 'Done')),
  updated_at timestamptz not null default now(),
  unique (user_id, topic_id)
);

alter table public.user_topic_progress
  add column if not exists topic_id text,
  add column if not exists status text not null default 'Not started',
  add column if not exists updated_at timestamptz not null default now();

create index if not exists user_topic_progress_user_idx
  on public.user_topic_progress (user_id, topic_id);

alter table public.user_topic_progress enable row level security;

grant select, insert, update, delete on public.user_topic_progress to authenticated;
grant all on public.user_topic_progress to service_role;

drop policy if exists "Users can view their own topic progress" on public.user_topic_progress;
create policy "Users can view their own topic progress"
  on public.user_topic_progress for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own topic progress" on public.user_topic_progress;
create policy "Users can insert their own topic progress"
  on public.user_topic_progress for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own topic progress" on public.user_topic_progress;
create policy "Users can update their own topic progress"
  on public.user_topic_progress for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own topic progress" on public.user_topic_progress;
create policy "Users can delete their own topic progress"
  on public.user_topic_progress for delete to authenticated
  using (auth.uid() = user_id);

notify pgrst, 'reload schema';
