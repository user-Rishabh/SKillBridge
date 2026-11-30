-- SkillBridge: Decoupled Browser Voice Pipeline Columns
-- Safe to re-run (IF NOT EXISTS), ending with schema reload.

alter table public.interview_sessions
  add column if not exists plan jsonb;

alter table public.interview_turns
  add column if not exists input_mode text default 'voice',
  add column if not exists needs_review boolean default false;

notify pgrst, 'reload schema';
