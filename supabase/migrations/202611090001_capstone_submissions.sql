-- Role-based capstone repository submissions.
-- Review decisions are written by a trusted reviewer/service role, not by the learner.
create table if not exists public.capstone_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  repository_url text not null check (repository_url ~ '^https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/?$'),
  status text not null default 'submitted' check (status in ('submitted', 'under_review', 'approved', 'changes_requested')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  feedback text not null default '',
  reviewer_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists capstone_submissions_user_project_idx
  on public.capstone_submissions (user_id, project_id, submitted_at desc);

alter table public.capstone_submissions enable row level security;
grant select, insert on public.capstone_submissions to authenticated;
grant all on public.capstone_submissions to service_role;

drop policy if exists "Learners can view their capstone submissions" on public.capstone_submissions;
create policy "Learners can view their capstone submissions"
  on public.capstone_submissions for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Learners can submit their own capstones" on public.capstone_submissions;
create policy "Learners can submit their own capstones"
  on public.capstone_submissions for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

-- Trusted reviewers receive an explicit decision path without granting learners
-- permission to edit review status or feedback.
create or replace function public.review_capstone_submission(
  p_submission_id uuid,
  p_status text,
  p_feedback text default ''
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') not in ('reviewer', 'admin') then
    raise exception 'Reviewer access required';
  end if;

  if p_status not in ('under_review', 'approved', 'changes_requested') then
    raise exception 'Unsupported review status';
  end if;

  update public.capstone_submissions
    set status = p_status,
        feedback = coalesce(p_feedback, ''),
        reviewed_at = now(),
        reviewer_id = auth.uid()
    where id = p_submission_id;

  if not found then
    raise exception 'Submission not found';
  end if;
end;
$$;

revoke all on function public.review_capstone_submission(uuid, text, text) from public;
grant execute on function public.review_capstone_submission(uuid, text, text) to authenticated;
