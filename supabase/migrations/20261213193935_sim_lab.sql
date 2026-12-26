create table public.sim_runs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  created_by uuid,
  scenario_slug text not null,
  title text not null,
  task text not null,
  source_md text not null,
  objectives jsonb not null,
  persona_count int not null check (persona_count between 1 and 1000),
  rounds int not null check (rounds between 1 and 5),
  status text not null default 'queued' check (status in ('queued','running','completed','failed','cancelled')),
  current_round int not null default 0,
  workflow_run_id text,
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index sim_runs_org_idx on public.sim_runs(org_id, created_at desc);

create table public.sim_personas (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.sim_runs(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  idx int not null,
  name text not null,
  profile jsonb not null,
  unique (run_id, idx)
);

create table public.sim_rounds (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.sim_runs(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  round int not null,
  status text not null default 'running' check (status in ('running','completed','failed')),
  curriculum jsonb not null,
  trials_done int not null default 0,
  cold_score numeric,
  trained_score numeric,
  cold_pass_rate numeric,
  trained_pass_rate numeric,
  per_objective jsonb,
  by_segment jsonb,
  insights jsonb,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (run_id, round)
);

create table public.sim_trials (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.sim_runs(id) on delete cascade,
  round_id uuid not null references public.sim_rounds(id) on delete cascade,
  persona_id uuid not null references public.sim_personas(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  cold_score numeric not null,
  trained_score numeric not null,
  per_objective jsonb not null,
  notes jsonb,
  created_at timestamptz not null default now(),
  unique (round_id, persona_id)
);
create index sim_trials_round_idx on public.sim_trials(round_id);

alter table public.sim_runs enable row level security;
alter table public.sim_personas enable row level security;
alter table public.sim_rounds enable row level security;
alter table public.sim_trials enable row level security;
create policy sim_runs_read on public.sim_runs for select using (is_org_member(org_id));
create policy sim_personas_read on public.sim_personas for select using (is_org_member(org_id));
create policy sim_rounds_read on public.sim_rounds for select using (is_org_member(org_id));
create policy sim_trials_read on public.sim_trials for select using (is_org_member(org_id));

create or replace function public.sim_bump_trials(p_round uuid, p_n int) returns void language sql security definer set search_path = public as $$
  update sim_rounds set trials_done = trials_done + p_n where id = p_round;
$$;
revoke all on function public.sim_bump_trials(uuid, int) from public, anon, authenticated;
