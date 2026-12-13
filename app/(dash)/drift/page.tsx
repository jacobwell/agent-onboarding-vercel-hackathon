import Link from 'next/link'
import type { Metadata } from 'next'
import { requireOrg } from '@/lib/auth'
import { relTime } from '@/lib/dashboard'
import { Empty, PageHeader } from '@/components/dash/shell'

export const metadata: Metadata = { title: 'Drift' }

export default async function DriftPage() {
  const { supabase } = await requireOrg()
  const { data: events } = await supabase
    .from('drift_events')
    .select('id, source_id, old_version, new_version, changed_chunk_ids, affected_objectives, affected_cert_ids, detected_at')
    .order('detected_at', { ascending: false })
    .limit(50)

  const certIds = [...new Set((events ?? []).flatMap((e) => (e.affected_cert_ids ?? []) as string[]))]
  const sourceIds = [...new Set((events ?? []).map((e) => e.source_id))]

  const [sourcesRes, certsRes, jobsRes] = await Promise.all([
    sourceIds.length ? supabase.from('brain_sources').select('id, title').in('id', sourceIds) : Promise.resolve({ data: [] }),
    certIds.length ? supabase.from('certifications').select('id, agent_id').in('id', certIds) : Promise.resolve({ data: [] }),
    certIds.length
      ? supabase.from('recert_jobs').select('certification_id, status, board_task_id').in('certification_id', certIds)
      : Promise.resolve({ data: [] }),
  ])

  const agentIds = [...new Set((certsRes.data ?? []).map((c) => c.agent_id))]
  const { data: agents } = agentIds.length
    ? await supabase.from('agents').select('id, board_profile').in('id', agentIds)
    : { data: [] as { id: string; board_profile: string }[] }

  const title = new Map((sourcesRes.data ?? []).map((s) => [s.id, s.title]))
  const certAgent = new Map((certsRes.data ?? []).map((c) => [c.id, c.agent_id]))
  const profile = new Map((agents ?? []).map((a) => [a.id, a.board_profile]))
  const job = new Map((jobsRes.data ?? []).map((j) => [j.certification_id, j]))

  return (
    <>
      <PageHeader
        title="Drift"
        description="When a Brain source changes, FirstDay traces changed chunks to the objectives they taught, revokes the certifications that depended on them, and opens a recert task on Board."
      />
      {events?.length ? (
        <ol className="flex flex-col gap-4">
          {events.map((e) => {
            const certs = (e.affected_cert_ids ?? []) as string[]
            const agentsHit = [...new Set(certs.map((c) => certAgent.get(c)).filter(Boolean) as string[])]
            return (
              <li key={e.id} className="flex flex-col gap-4 rounded-lg border bg-card p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-pretty">
                    {'Change in '}
                    <span className="font-mono font-medium">{title.get(e.source_id) ?? 'a source'}</span>
                    {` invalidated ${certs.length} certification${certs.length === 1 ? '' : 's'} across ${agentsHit.length} agent${agentsHit.length === 1 ? '' : 's'}.`}
                  </p>
                  <time dateTime={e.detected_at} className="text-xs text-muted-foreground">
                    v{e.old_version} → v{e.new_version} · {relTime(e.detected_at)}
                  </time>
                </div>
                <dl className="grid gap-4 text-sm md:grid-cols-3">
                  <div className="flex flex-col gap-1.5">
                    <dt className="text-xs text-muted-foreground">Changed chunks</dt>
                    <dd className="font-mono tabular-nums">{e.changed_chunk_ids?.length ?? 0}</dd>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <dt className="text-xs text-muted-foreground">Affected objectives</dt>
                    <dd className="flex flex-wrap gap-1">
                      {(e.affected_objectives ?? []).length ? (
                        e.affected_objectives.map((o: string) => (
                          <span key={o} className="rounded-sm bg-stale/25 px-1.5 py-0.5 font-mono text-xs text-stale-foreground">
                            {o}
                          </span>
                        ))
                      ) : (
                        <span className="text-muted-foreground">None cited</span>
                      )}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <dt className="text-xs text-muted-foreground">Recertification</dt>
                    <dd>
                      {certs.length ? (
                        <ul className="flex flex-col gap-1">
                          {certs.map((c) => {
                            const a = certAgent.get(c)
                            const j = job.get(c)
                            return (
                              <li key={c} className="flex items-center justify-between gap-2">
                                {a ? (
                                  <Link href={`/agents/${a}`} className="font-mono hover:underline">
                                    {profile.get(a) ?? 'agent'}
                                  </Link>
                                ) : (
                                  <span className="text-muted-foreground">unknown</span>
                                )}
                                <span className="font-mono text-xs text-muted-foreground">{j ? `${j.status}${j.board_task_id ? ` · ${j.board_task_id}` : ''}` : 'queued'}</span>
                              </li>
                            )
                          })}
                        </ul>
                      ) : (
                        <span className="text-muted-foreground">No certifications depended on this text.</span>
                      )}
                    </dd>
                  </div>
                </dl>
              </li>
            )
          })}
        </ol>
      ) : (
        <Empty>No drift detected. Update a source in Brain after agents are certified to see this in action.</Empty>
      )}
    </>
  )
}
