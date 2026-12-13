import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireOrg } from '@/lib/auth'
import { loadArchetypes, pct, relTime } from '@/lib/dashboard'
import { Empty, PageHeader, Section } from '@/components/dash/shell'
import { ManagerCheckins, PipBanner, type CheckinMessage, type CheckinRow, type PipRow } from '@/components/dash/manager-checkins'

type Statement = {
  object?: { id?: string; definition?: { name?: Record<string, string> } }
  result?: { score?: { scaled?: number }; success?: boolean }
}

export default async function AgentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const { supabase } = await requireOrg()

  const [agentRes, certsRes, xapiRes, signalsRes, archetypes] = await Promise.all([
    supabase.from('agents').select('id, board_profile, harness, model, created_at').eq('id', id).maybeSingle(),
    supabase
      .from('certifications')
      .select('id, archetype_id, course_id, task_ref, score, issued_at, expires_at, revoked_at, revoked_reason')
      .eq('agent_id', id)
      .order('issued_at', { ascending: false })
      .limit(50),
    supabase.from('xapi_statements').select('id, verb, object_id, statement, stored_at').eq('agent_id', id).order('stored_at', { ascending: false }).limit(100),
    supabase.from('performance_signals').select('id, board_task_id, kind, objective_id, evidence, created_at').eq('agent_id', id).order('created_at', { ascending: false }).limit(50),
    loadArchetypes(supabase),
  ])

  const agent = agentRes.data
  if (!agent) notFound()
  const now = Date.now()

  const [checkinsRes, pipRes] = await Promise.all([
    supabase
      .from('manager_checkins')
      .select('id, passed, score, status, rating, summary, strengths, growth, created_at')
      .eq('agent_id', id)
      .order('created_at', { ascending: false })
      .limit(10),
    supabase.from('pips').select('id, status, reason, goals, ratings, created_at, resolution').eq('agent_id', id).eq('status', 'active').maybeSingle(),
  ])
  const checkins = (checkinsRes.data ?? []) as CheckinRow[]
  const { data: messages } = checkins.length
    ? await supabase
        .from('checkin_messages')
        .select('checkin_id, role, text, created_at')
        .in('checkin_id', checkins.map((c) => c.id))
        .order('created_at', { ascending: true })
    : { data: [] }
  const rated = checkins.filter((c) => c.rating)
  const avgRating = rated.length ? rated.reduce((a, c) => a + (c.rating ?? 0), 0) / rated.length : null

  return (
    <>
      <PageHeader title={agent.board_profile} description={`${agent.harness} · ${agent.model} · registered ${relTime(agent.created_at)}`}>
        <Link href="/agents" className="text-sm text-muted-foreground hover:text-foreground">
          ← All agents
        </Link>
      </PageHeader>

      {pipRes.data && <PipBanner pip={pipRes.data as PipRow} />}

      <Section
        title="Manager 1:1s"
        description={
          avgRating
            ? `After every quiz the manager agent debriefs, answers questions, and rates learning. Average ${avgRating.toFixed(1)} / 5 over ${rated.length}.`
            : 'After every quiz the manager agent debriefs, answers questions, and rates learning.'
        }
      >
        <ManagerCheckins checkins={checkins} messages={(messages ?? []) as CheckinMessage[]} />
      </Section>

      <Section title="Certifications">
        {certsRes.data?.length ? (
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th scope="col" className="px-4 py-2 font-medium">Archetype</th>
                  <th scope="col" className="px-4 py-2 font-medium">Score</th>
                  <th scope="col" className="px-4 py-2 font-medium">Status</th>
                  <th scope="col" className="px-4 py-2 font-medium">Issued</th>
                  <th scope="col" className="px-4 py-2 font-medium">Course</th>
                </tr>
              </thead>
              <tbody>
                {certsRes.data.map((c) => {
                  const arch = archetypes.byId.get(c.archetype_id)
                  const expired = new Date(c.expires_at).getTime() < now
                  const status = c.revoked_at ? `revoked (${c.revoked_reason ?? 'manual'})` : expired ? 'expired' : 'active'
                  const tone = c.revoked_at || expired ? 'text-stale-foreground' : 'text-primary'
                  return (
                    <tr key={c.id} className="border-b last:border-0">
                      <td className="px-4 py-2.5">
                        <span className="font-medium">{arch?.title ?? 'Unknown'}</span>
                        <span className="block font-mono text-xs text-muted-foreground">
                          v{arch?.version}
                          {c.task_ref ? ` · ${c.task_ref}` : ''}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">{pct(Number(c.score))}</td>
                      <td className={`px-4 py-2.5 ${tone}`}>{status}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{relTime(c.issued_at)}</td>
                      <td className="px-4 py-2.5">
                        <Link href={`/courses/${c.course_id}`} className="text-primary underline-offset-4 hover:underline">
                          View
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No certifications yet. This worker will be sent to a course the first time the gate checks it.</Empty>
        )}
      </Section>

      <div className="grid gap-10 md:grid-cols-[3fr_2fr]">
        <Section title="Transcript" description="xAPI statements, newest first.">
          {xapiRes.data?.length ? (
            <ol className="flex flex-col border-l pl-4">
              {xapiRes.data.map((s) => {
                const st = s.statement as Statement
                const name = st.object?.definition?.name?.['en-US'] ?? s.object_id.split('/').slice(-2).join('/')
                const score = st.result?.score?.scaled
                return (
                  <li key={s.id} className="relative flex flex-col gap-0.5 py-2">
                    <span
                      aria-hidden
                      className={`absolute top-3.5 -left-[21px] size-2 rounded-full ${s.verb === 'failed' ? 'bg-destructive' : s.verb === 'passed' || s.verb === 'certified' ? 'bg-primary' : 'bg-border'}`}
                    />
                    <span className="text-sm">
                      <span className="font-mono font-medium">{s.verb}</span> <span className="text-muted-foreground">{name}</span>
                      {typeof score === 'number' && <span className="font-mono tabular-nums"> · {pct(score)}</span>}
                    </span>
                    <time dateTime={s.stored_at} className="text-xs text-muted-foreground">
                      {relTime(s.stored_at)}
                    </time>
                  </li>
                )
              })}
            </ol>
          ) : (
            <Empty>No learning activity recorded yet.</Empty>
          )}
        </Section>

        <Section title="Performance signals" description="Evidence from real Board work.">
          {signalsRes.data?.length ? (
            <ul className="divide-y rounded-lg border bg-card">
              {signalsRes.data.map((s) => (
                <li key={s.id} className="flex flex-col gap-0.5 px-4 py-3">
                  <span className="text-sm">
                    <span className="font-mono">{s.kind}</span>
                    {s.objective_id && <span className="text-muted-foreground"> · {s.objective_id}</span>}
                  </span>
                  {s.evidence && <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{s.evidence}</span>}
                  <span className="font-mono text-xs text-muted-foreground">
                    {s.board_task_id} · {relTime(s.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No signals yet.</Empty>
          )}
        </Section>
      </div>
    </>
  )
}
