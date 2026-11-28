-- SkillBridge: Per-user concept accuracy over the most recent 6 answers per (topic_id, concept)
-- Uses SECURITY INVOKER so Supabase Row Level Security on test_attempts and test_answers applies.
-- Safe to re-run.

create or replace function public.get_user_concept_stats()
returns table (
  topic_id text,
  concept text,
  answers_considered integer,
  correct_count integer,
  accuracy numeric,
  last_answered_at timestamptz
)
language sql
stable
security invoker
set search_path = public
as $$
  with ranked_answers as (
    select
      ta.topic_id,
      ans.concept,
      ans.is_correct,
      ta.completed_at,
      row_number() over (
        partition by ta.topic_id, ans.concept
        order by ta.completed_at desc, ans.id desc
      ) as rn
    from public.test_answers ans
    join public.test_attempts ta
      on ta.id = ans.attempt_id
    where ans.user_id = auth.uid()
      and ta.user_id = auth.uid()
  ),
  recent_six as (
    select
      topic_id,
      concept,
      is_correct,
      completed_at
    from ranked_answers
    where rn <= 6
  )
  select
    r.topic_id,
    r.concept,
    count(*)::integer as answers_considered,
    sum(case when r.is_correct then 1 else 0 end)::integer as correct_count,
    round(
      (sum(case when r.is_correct then 1 else 0 end)::numeric / count(*)::numeric) * 100,
      1
    ) as accuracy,
    max(r.completed_at) as last_answered_at
  from recent_six r
  group by r.topic_id, r.concept
  order by accuracy asc, last_answered_at desc;
$$;

grant execute on function public.get_user_concept_stats() to authenticated;

notify pgrst, 'reload schema';
