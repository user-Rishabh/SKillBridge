-- SkillBridge: Rich-text video & study notes stored per user
-- Safe to re-run (uses IF NOT EXISTS and DROP POLICY IF EXISTS).

create table if not exists public.user_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled note',
  content jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  topic_id text,
  video_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_notes
  add column if not exists title text not null default 'Untitled note',
  add column if not exists content jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  add column if not exists topic_id text,
  add column if not exists video_id text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create index if not exists user_notes_user_updated_idx
  on public.user_notes (user_id, updated_at desc);

create index if not exists user_notes_user_topic_idx
  on public.user_notes (user_id, topic_id);

alter table public.user_notes enable row level security;

grant select, insert, update, delete on public.user_notes to authenticated;
grant all on public.user_notes to service_role;

drop policy if exists "Users can view their own notes" on public.user_notes;
create policy "Users can view their own notes"
  on public.user_notes for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own notes" on public.user_notes;
create policy "Users can insert their own notes"
  on public.user_notes for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own notes" on public.user_notes;
create policy "Users can update their own notes"
  on public.user_notes for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own notes" on public.user_notes;
create policy "Users can delete their own notes"
  on public.user_notes for delete to authenticated
  using (auth.uid() = user_id);

notify pgrst, 'reload schema';
