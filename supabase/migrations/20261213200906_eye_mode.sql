alter table public.agents
  add column if not exists department text,
  add column if not exists team text,
  add column if not exists role_family text,
  add column if not exists seniority text check (seniority in ('intern','junior','mid','senior','staff','principal'));
create index if not exists agents_org_dept_team_idx on public.agents(org_id, department, team);

alter table public.sim_runs
  add column if not exists variant_group uuid,
  add column if not exists variant_label text,
  add column if not exists variant_note text;
create index if not exists sim_runs_variant_group_idx on public.sim_runs(variant_group);

create table if not exists public.eye_insights (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  scope jsonb not null default '{}'::jsonb,
  kind text not null check (kind in ('risk','win','action')),
  headline text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists eye_insights_org_idx on public.eye_insights(org_id, created_at desc);
alter table public.eye_insights enable row level security;
create policy eye_insights_read on public.eye_insights for select using (is_org_member(org_id));
