begin;
create extension if not exists vector with schema extensions;

create table public.orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  board_channel text not null default 'work',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.org_members (
  org_id uuid not null references public.orgs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','member')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index on public.org_members(user_id);

create or replace function public.is_org_member(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.org_members m where m.org_id = p_org and m.user_id = auth.uid());
$$;
revoke all on function public.is_org_member(uuid) from public;
grant execute on function public.is_org_member(uuid) to authenticated;

create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  name text not null,
  prefix text not null,
  key_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create table public.brain_sources (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  kind text not null default 'upload' check (kind in ('upload','url','repo','board_channel')),
  uri text,
  title text not null,
  content text not null,
  content_hash text not null,
  version int not null default 1,
  ingested_at timestamptz not null default now(),
  unique (org_id, title)
);

create table public.brain_chunks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  source_id uuid not null references public.brain_sources(id) on delete cascade,
  source_version int not null,
  ordinal int not null,
  text text not null,
  text_hash text not null,
  embedding extensions.vector(1536),
  token_count int not null default 0,
  superseded_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.brain_chunks(org_id, source_id) where superseded_at is null;
create index on public.brain_chunks using hnsw (embedding extensions.vector_cosine_ops);

create table public.archetypes (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  version int not null default 1,
  title text not null,
  description text not null,
  objectives jsonb not null,
  pass_threshold numeric not null default 0.8,
  recert_days int not null default 30,
  per_task boolean not null default false,
  published_at timestamptz not null default now(),
  unique (slug, version)
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  archetype_id uuid not null references public.archetypes(id),
  role text not null default 'worker',
  task_ref text,
  task_brief text,
  brain_snapshot_hash text not null,
  cache_key text not null,
  generated_by_model text not null,
  summary text not null default '',
  lessons jsonb not null,
  item_bank jsonb not null,
  created_at timestamptz not null default now(),
  unique (org_id, cache_key)
);

create table public.course_objective_chunks (
  course_id uuid not null references public.courses(id) on delete cascade,
  objective_id text not null,
  chunk_id uuid not null references public.brain_chunks(id) on delete cascade,
  primary key (course_id, objective_id, chunk_id)
);
create index on public.course_objective_chunks(chunk_id);

create table public.agents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  board_profile text not null,
  harness text not null,
  model text not null,
  fingerprint text not null,
  created_at timestamptz not null default now(),
  unique (org_id, fingerprint)
);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  agent_id uuid not null references public.agents(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress','passed','failed')),
  items jsonb not null,
  answers jsonb not null default '[]'::jsonb,
  score numeric,
  per_objective jsonb,
  evaluator_model text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index on public.attempts(agent_id, course_id);

create table public.certifications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  agent_id uuid not null references public.agents(id) on delete cascade,
  archetype_id uuid not null references public.archetypes(id),
  course_id uuid not null references public.courses(id) on delete cascade,
  attempt_id uuid references public.attempts(id) on delete set null,
  task_ref text,
  score numeric not null,
  per_objective jsonb not null default '{}'::jsonb,
  token_hash text not null unique,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  revoked_reason text
);
create index on public.certifications(agent_id) where revoked_at is null;

create table public.xapi_statements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  agent_id uuid references public.agents(id) on delete cascade,
  verb text not null,
  object_id text not null,
  statement jsonb not null,
  stored_at timestamptz not null default now()
);
create index on public.xapi_statements(org_id, stored_at desc);
create index on public.xapi_statements(agent_id, stored_at desc);

create table public.drift_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  source_id uuid not null references public.brain_sources(id) on delete cascade,
  old_version int not null,
  new_version int not null,
  changed_chunk_ids uuid[] not null default '{}',
  affected_objectives text[] not null default '{}',
  affected_cert_ids uuid[] not null default '{}',
  detected_at timestamptz not null default now()
);

create table public.recert_jobs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  certification_id uuid not null references public.certifications(id) on delete cascade,
  reason text not null check (reason in ('expiry','drift','performance')),
  board_task_id text,
  status text not null default 'queued' check (status in ('queued','posted','done','failed')),
  created_at timestamptz not null default now()
);

create table public.performance_signals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  agent_id uuid references public.agents(id) on delete cascade,
  board_task_id text,
  kind text not null check (kind in ('question','review_reject','rework','convention_violation')),
  objective_id text,
  evidence text,
  created_at timestamptz not null default now()
);

create table public.task_runs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  agent_id uuid references public.agents(id) on delete set null,
  board_task_id text,
  task_title text not null,
  cohort text not null check (cohort in ('cold','certified')),
  questions int not null default 0,
  review_rejects int not null default 0,
  tokens int not null default 0,
  onboarding_tokens int not null default 0,
  duration_s int not null default 0,
  first_pass boolean not null default false,
  completed_at timestamptz not null default now()
);

-- RLS: members read their org; all writes go through server code (service role) after membership / API-key checks.
do $$
declare t text;
begin
  foreach t in array array['orgs','org_members','api_keys','brain_sources','brain_chunks','courses','agents','attempts','certifications','xapi_statements','drift_events','recert_jobs','performance_signals','task_runs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

create policy orgs_read on public.orgs for select to authenticated using (public.is_org_member(id));
create policy members_read on public.org_members for select to authenticated using (public.is_org_member(org_id));
create policy keys_read on public.api_keys for select to authenticated using (public.is_org_member(org_id));
create policy sources_read on public.brain_sources for select to authenticated using (public.is_org_member(org_id));
create policy chunks_read on public.brain_chunks for select to authenticated using (public.is_org_member(org_id));
create policy courses_read on public.courses for select to authenticated using (public.is_org_member(org_id));
create policy agents_read on public.agents for select to authenticated using (public.is_org_member(org_id));
create policy attempts_read on public.attempts for select to authenticated using (public.is_org_member(org_id));
create policy certs_read on public.certifications for select to authenticated using (public.is_org_member(org_id));
create policy xapi_read on public.xapi_statements for select to authenticated using (public.is_org_member(org_id));
create policy drift_read on public.drift_events for select to authenticated using (public.is_org_member(org_id));
create policy recert_read on public.recert_jobs for select to authenticated using (public.is_org_member(org_id));
create policy signals_read on public.performance_signals for select to authenticated using (public.is_org_member(org_id));
create policy runs_read on public.task_runs for select to authenticated using (public.is_org_member(org_id));
-- course_objective_chunks has no org_id; gate through the parent course
alter table public.course_objective_chunks enable row level security;
revoke all on public.course_objective_chunks from anon, authenticated;
grant select on public.course_objective_chunks to authenticated;
grant all on public.course_objective_chunks to service_role;
create policy coc_read on public.course_objective_chunks for select to authenticated
  using (exists (select 1 from public.courses c where c.id = course_id and public.is_org_member(c.org_id)));

-- archetypes are global, read-only curriculum
alter table public.archetypes enable row level security;
revoke all on public.archetypes from anon, authenticated;
grant select on public.archetypes to authenticated;
grant all on public.archetypes to service_role;
create policy archetypes_read on public.archetypes for select to authenticated using (true);

-- vector search, called only by server code with the org resolved server-side
create or replace function public.match_chunks(p_org uuid, p_embedding extensions.vector(1536), p_k int default 8)
returns table (id uuid, source_id uuid, source_title text, source_version int, text text, similarity float)
language sql stable set search_path = '' as $$
  select c.id, c.source_id, s.title, c.source_version, c.text,
         1 - (c.embedding operator(extensions.<=>) p_embedding) as similarity
  from public.brain_chunks c join public.brain_sources s on s.id = c.source_id
  where c.org_id = p_org and c.superseded_at is null and c.embedding is not null
  order by c.embedding operator(extensions.<=>) p_embedding
  limit least(greatest(p_k, 1), 25);
$$;
revoke all on function public.match_chunks(uuid, extensions.vector, int) from public, anon, authenticated;
grant execute on function public.match_chunks(uuid, extensions.vector, int) to service_role;
commit;
