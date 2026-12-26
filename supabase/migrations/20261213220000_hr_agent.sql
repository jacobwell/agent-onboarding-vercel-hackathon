-- HR agent: course assignments and the HR case queue.
-- RLS is enabled with no policies: only the service role (the eve HR agent and server code) can read or write these tables.

create table if not exists public.course_assignments (
  id uuid default gen_random_uuid() not null,
  org_id uuid not null,
  agent_id uuid not null,
  course_id uuid not null,
  status text default 'assigned'::text not null,
  reason text default ''::text not null,
  due_at timestamp with time zone,
  assigned_by text default 'hr-agent'::text not null,
  created_at timestamp with time zone default now() not null,
  completed_at timestamp with time zone,
  constraint course_assignments_pkey PRIMARY KEY (id),
  constraint course_assignments_agent_id_fkey FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE CASCADE,
  constraint course_assignments_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  constraint course_assignments_org_id_fkey FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  constraint course_assignments_status_check CHECK ((status = ANY (ARRAY['assigned'::text, 'in_progress'::text, 'completed'::text, 'cancelled'::text])))
);
create unique index if not exists course_assignments_open_uniq ON public.course_assignments USING btree (agent_id, course_id) WHERE (status = ANY (ARRAY['assigned'::text, 'in_progress'::text]));
create index if not exists course_assignments_org_idx ON public.course_assignments USING btree (org_id, created_at DESC);
alter table public.course_assignments enable row level security;

create table if not exists public.hr_cases (
  id uuid default gen_random_uuid() not null,
  org_id uuid not null,
  agent_id uuid,
  pip_id uuid,
  checkin_id uuid,
  course_id uuid,
  kind text not null,
  title text not null,
  body text default ''::text not null,
  status text default 'open'::text not null,
  author text default 'hr-agent'::text not null,
  created_at timestamp with time zone default now() not null,
  resolved_at timestamp with time zone,
  constraint hr_cases_pkey PRIMARY KEY (id),
  constraint hr_cases_agent_id_fkey FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE CASCADE,
  constraint hr_cases_checkin_id_fkey FOREIGN KEY (checkin_id) REFERENCES manager_checkins(id) ON DELETE SET NULL,
  constraint hr_cases_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE SET NULL,
  constraint hr_cases_org_id_fkey FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  constraint hr_cases_pip_id_fkey FOREIGN KEY (pip_id) REFERENCES pips(id) ON DELETE SET NULL,
  constraint hr_cases_kind_check CHECK ((kind = ANY (ARRAY['chat_review'::text, 'note'::text, 'decision'::text, 'course_edit'::text, 'improvement'::text]))),
  constraint hr_cases_status_check CHECK ((status = ANY (ARRAY['open'::text, 'resolved'::text])))
);
create index if not exists hr_cases_org_idx ON public.hr_cases USING btree (org_id, created_at DESC);
alter table public.hr_cases enable row level security;
