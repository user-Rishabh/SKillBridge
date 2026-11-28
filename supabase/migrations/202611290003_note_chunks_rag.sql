-- SkillBridge RAG: pgvector extension, note_chunks table, match_note_chunks RPC, and RLS
-- Safe to re-run (uses IF NOT EXISTS and DROP POLICY IF EXISTS).

-- 1. Enable pgvector extension
create extension if not exists vector;

-- 2. Store chunked markdown notes and Gemini embeddings
-- Default dimension is 768 (matches GEMINI_EMBEDDING_DIMENSION=768).
create table if not exists public.note_chunks (
  id uuid primary key default gen_random_uuid(),
  topic_id text not null,
  skill text not null,
  title text not null,
  heading text not null,
  content text not null,
  chunk_index integer not null,
  embedding vector(768) not null,
  updated_at timestamptz not null default now(),
  unique (topic_id, chunk_index)
);

alter table public.note_chunks
  add column if not exists topic_id text,
  add column if not exists skill text,
  add column if not exists title text,
  add column if not exists heading text,
  add column if not exists content text,
  add column if not exists chunk_index integer,
  add column if not exists embedding vector(768),
  add column if not exists updated_at timestamptz not null default now();

create index if not exists note_chunks_topic_idx
  on public.note_chunks (topic_id, chunk_index);

create index if not exists note_chunks_embedding_idx
  on public.note_chunks using hnsw (embedding vector_cosine_ops);

-- 3. RLS: authenticated users can read; only service_role can write
alter table public.note_chunks enable row level security;

grant select on public.note_chunks to authenticated;
grant all on public.note_chunks to service_role;

drop policy if exists "Authenticated users can read note chunks" on public.note_chunks;
create policy "Authenticated users can read note chunks"
  on public.note_chunks for select to authenticated
  using (true);

-- 4. Cosine similarity search function (optional filter by topic_id)
create or replace function public.match_note_chunks(
  query_embedding vector(768),
  match_count int default 5,
  filter_topic_id text default null
)
returns table (
  id uuid,
  topic_id text,
  skill text,
  title text,
  heading text,
  content text,
  chunk_index integer,
  similarity float
)
language sql
stable
as $$
  select
    nc.id,
    nc.topic_id,
    nc.skill,
    nc.title,
    nc.heading,
    nc.content,
    nc.chunk_index,
    1 - (nc.embedding <=> query_embedding) as similarity
  from public.note_chunks nc
  where filter_topic_id is null
     or filter_topic_id = ''
     or nc.topic_id = filter_topic_id
  order by nc.embedding <=> query_embedding
  limit greatest(coalesce(match_count, 5), 1);
$$;

grant execute on function public.match_note_chunks(vector, int, text) to authenticated, service_role;

notify pgrst, 'reload schema';
