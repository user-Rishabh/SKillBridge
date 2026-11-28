-- SkillBridge: Topic-based "Areas to improve" RPC
-- Replaces the old concept-based function with latest completed attempt per topic (< 70% accuracy).
-- Uses SECURITY INVOKER so Supabase Row Level Security on test_attempts applies.
-- Safe to re-run.

drop function if exists public.get_user_concept_stats();

create or replace function public.get_user_topic_areas_to_improve()
returns table (
  topic_id text,
  correct_count integer,
  total_questions integer,
  accuracy numeric,
  last_attempt_at timestamptz
)
language sql
stable
security invoker
set search_path = public
as $$
  with latest_per_topic as (
    select distinct on (ta.topic_id)
      ta.topic_id,
      ta.correct_count,
      ta.total_questions,
      round(
        (ta.correct_count::numeric / nullif(ta.total_questions, 0)::numeric) * 100,
        1
      ) as accuracy,
      ta.completed_at as last_attempt_at
    from public.test_attempts ta
    where ta.user_id = auth.uid()
      and ta.completed_at is not null
      and ta.total_questions > 0
    order by ta.topic_id, ta.completed_at desc, ta.id desc
  )
  select
    l.topic_id,
    l.correct_count,
    l.total_questions,
    l.accuracy,
    l.last_attempt_at
  from latest_per_topic l
  where l.accuracy < 70
  order by l.accuracy asc, l.last_attempt_at desc;
$$;

grant execute on function public.get_user_topic_areas_to_improve() to authenticated;

notify pgrst, 'reload schema';
