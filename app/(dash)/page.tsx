import Link from 'next/link'
import { requireOrg } from '@/lib/auth'
import { loadArchetypes, pct, relTime } from '@/lib/dashboard'
import { Empty, PageHeader, Section } from '@/components/dash/shell'
import { CohortTable, type CohortStats } from '@/components/dash/cohort-table'
import { ClearDemoData, LoadDemoData } from '@/components/dash/demo-data'
import { hasDemoData } from '@/lib/demo-seed'

export default async function OverviewPage() {
  const { supabase, org } = await requireOrg()
  const nowIso = new Date().toISOString()

  const [agents, activeCerts, runs, drift, sources, archetypes, attempts, demoLoaded] = await Promise.all([
    supabase.from('agents').select('id', { count: 'exact', head: true }),
    supabase.from('certifications').select('id', { count: 'exact', head: true }).is('revoked_at', null).gt('expires_at', nowIso),
    supabase
      .from('task_runs')
      .select('cohort, questions, review_rejects, tokens, onboarding_tokens, first_pass')
      .order('completed_at', { ascending: false })
      .limit(1000),
    supabase
      .from('drift_events')
      .select('id, source_id, old_version, new_version, affected_cert_ids, detected_at')
      .order('detected_at', { ascending: false })
      .limit(5),
    supabase.from('brain_sources').select('id, title'),
    loadArchetypes(supabase),
    supabase.from('attempts').select('course_id, status, courses(archetype_id)').neq('status', 'started').limit(2000),
    hasDemoData(org.id),
  ])

  const cohorts = (['cold', 'certified'] as const).map((cohort): CohortStats => {
    const rs = (runs.data ?? []).filter((r) => r.cohort === cohort)
    const avg = (f: (r: (typeof rs)[number]) => number) => (rs.length ? rs.reduce((a, r) => a + f(r), 0) / rs.length : null)
    return {
      cohort,
      runs: rs.length,
      firstPass: avg((r) => (r.first_pass ? 1 : 0)),
      questions: avg((r) => r.questions ?? 0),
      rejects: avg((r) => r.review_rejects ?? 0),
      tokens: avg((r) => (r.tokens ?? 0) + (r.onboarding_tokens ?? 0)),
    }
  })

  const sourceTitle = new Map((sources.data ?? []).map((s) => [s.id, s.title]))
  const passRate = new Map<string, { passed: number; total: number }>()
  for (const a of attempts.data ?? []) {
    const archId = (a.courses as unknown as { archetype_id: string } | null)?.archetype_id
    const slug = archId ? archetypes.byId.get(archId)?.slug : undefined
    if (!slug) continue
    const s = passRate.get(slug) ?? { passed: 0, total: 0 }
    s.total++
    if (a.status === 'passed') s.passed++
    passRate.set(slug, s)
  }

  const stats = [
    { label: 'Agents', value: agents.count ?? 0, href: '/agents' },
    { label: 'Active certifications', value: activeCerts.count ?? 0, href: '/agents' },
    { label: 'Brain sources', value: sources.data?.length ?? 0, href: '/brain' },
    { label: 'Drift events', value: drift.data?.length ?? 0, href: '/drift' },
  ]

  return (
    <>
      <PageHeader
        title={org.name}
        description={`Workers on #${org.board_channel} get a first day before they claim work: a course built from your Brain, an exam graded by a different model, and a certificate the gate checks.`}
      >
        {demoLoaded && <ClearDemoData />}
      </PageHeader>

      {!agents.count && <LoadDemoData />}

      <dl className="grid grid-cols-2 overflow-hidden rounded-lg border bg-card md:grid-cols-4">
        {stats.map((s, i) => (
          <Link
            key={s.label}
            href={s.href}
            className={`flex flex-col gap-1 px-4 py-4 hover:bg-muted/50 ${i % 2 ? 'border-l' : ''} ${i >= 2 ? 'border-t md:border-t-0' : ''} ${i === 2 ? 'md:border-l' : ''}`}
          >
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className="font-mono text-2xl font-semibold tabular-nums">{s.value}</dd>
          </Link>
        ))}
      </dl>

      <Section
        title="Cold vs. certified"
        description="Board task outcomes split by whether the worker held a valid certification when it claimed the task. Tokens include onboarding cost."
      >
        <CohortTable cohorts={cohorts} />
      </Section>

      <div className="grid gap-10 md:grid-cols-2">
        <Section title="Archetypes" description="What every worker is certified against.">
          <ul className="divide-y rounded-lg border bg-card">
            {archetypes.latest.map((a) => {
              const pr = passRate.get(a.slug)
              return (
                <li key={a.id} className="flex items-center justify-between gap-4 px-4 py-3">
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">{a.title}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {a.slug} v{a.version} · {a.objectives.length} objectives{a.per_task ? ' · per task' : ''}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                    {pr ? `${pct(pr.passed / pr.total)} pass · ${pr.total}` : 'no attempts'}
                  </span>
                </li>
              )
            })}
          </ul>
        </Section>

        <Section title="Recent drift" description="Knowledge changes that invalidated certifications.">
          {drift.data?.length ? (
            <ul className="divide-y rounded-lg border bg-card">
              {drift.data.map((d) => (
                <li key={d.id} className="flex items-start gap-3 px-4 py-3">
                  <span aria-hidden className="cell-stale mt-1 size-2.5 shrink-0 rounded-sm" />
                  <div className="flex min-w-0 flex-col">
                    <span className="text-sm text-pretty">
                      <span className="font-mono">{sourceTitle.get(d.source_id) ?? 'A source'}</span>
                      {` changed (v${d.old_version} → v${d.new_version}), revoking ${d.affected_cert_ids?.length ?? 0} certification${d.affected_cert_ids?.length === 1 ? '' : 's'}.`}
                    </span>
                    <span className="text-xs text-muted-foreground">{relTime(d.detected_at)}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No drift yet. Re-ingest a changed document in Brain to see certifications go stale.</Empty>
          )}
        </Section>
      </div>
    </>
  )
}
