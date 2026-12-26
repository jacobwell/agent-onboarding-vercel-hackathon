create table public.manager_checkins (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  agent_id uuid not null references public.agents(id) on delete cascade,
  attempt_id uuid not null unique references public.attempts(id) on delete cascade,
  course_id uuid not null,
  passed boolean not null,
  score numeric not null,
  status text not null default 'open' check (status in ('open','rated')),
  agent_turns int not null default 0,
  rating int check (rating between 1 and 5),
  summary text,
  strengths jsonb,
  growth jsonb,
  created_at timestamptz not null default now(),
  rated_at timestamptz
);
create index manager_checkins_agent_idx on public.manager_checkins(agent_id, created_at desc);

create table public.checkin_messages (
  id uuid primary key default gen_random_uuid(),
  checkin_id uuid not null references public.manager_checkins(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  role text not null check (role in ('manager','agent')),
  text text not null,
  created_at timestamptz not null default now()
);
create index checkin_messages_checkin_idx on public.checkin_messages(checkin_id, created_at);

create table public.pips (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  agent_id uuid not null references public.agents(id) on delete cascade,
  status text not null default 'active' check (status in ('active','completed','escalated','cancelled')),
  reason text not null,
  goals jsonb not null,
  ratings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolution text
);
create unique index pips_one_active on public.pips(agent_id) where status = 'active';

alter table public.manager_checkins enable row level security;
alter table public.checkin_messages enable row level security;
alter table public.pips enable row level security;
create policy manager_checkins_read on public.manager_checkins for select using (is_org_member(org_id));
create policy checkin_messages_read on public.checkin_messages for select using (is_org_member(org_id));
create policy pips_read on public.pips for select using (is_org_member(org_id));
