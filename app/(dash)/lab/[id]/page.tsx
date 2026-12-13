import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { requireOrg } from '@/lib/auth'
import { pct, relTime } from '@/lib/dashboard'
import type { SimObjective } from '@/lib/sim/scenarios'
import type { PersonaProfile } from '@/lib/sim/personas'
import { Empty, PageHeader, Section } from '@/components/dash/shell'
import { StatusPill } from '@/components/lab/status-pill'
import { AutoRefresh, CancelButton } from '@/components/lab/run-controls'
import { InsightLog, LearningCurve, LessonList, ObjectiveMatrix, SegmentBreakdown, type RoundRow } from '@/components/lab/run-report'

export const metadata: Metadata = { title: 'Simulation' }

export default async function SimRunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const { supabase } = await requireOrg()

  const { data: run } = await supabase.from('sim_runs').select('*').eq('id', id).maybeSingle()
  if (!run) notFound()

  const { data: roundData } = await supabase
    .from('sim_rounds')
    .select('id, round, status, trials_done, cold_score, trained_score, cold_pass_rate, trained_pass_rate, per_objective, by_segment, insights, curriculum')
    .eq('run_id', id)
    .order('round')
  const rounds = (roundData ?? []) as RoundRow[]
  const latestDone = [...rounds].reverse().find((r) => r.status === 'completed')
  const latest = rounds.at(-1)

  const { data: strugglers } = latestDone
    ? await supabase
        .from('sim_trials')
        .select('id, cold_score, trained_score, notes, sim_personas(name, profile)')
        .eq('round_id', latestDone.id)
        .order('trained_score')
        .limit(8)
    : { data: null }

  const active = run.status === 'queued' || run.status === 'running'
  const objectives = run.objectives as SimObjective[]

  return (
    <>
      <AutoRefresh active={active} />
      <PageHeader
        title={run.title}
        description={run.task}
      >
        <div className="flex items-center gap-3">
          <StatusPill status={run.status} round={run.current_round} rounds={run.rounds} />
          {active && <CancelButton runId={run.id} />}
        </div>
      </PageHeader>

      <p className="-mt-4 mb-8 text-xs text-muted-foreground">
        <Link href="/lab" className="underline-offset-4 hover:underline">
          Lab
        </Link>
        {` · ${run.persona_count} synthetic personas · ${run.rounds} round${run.rounds === 1 ? '' : 's'} · started ${relTime(run.created_at)}`}
      </p>

      {run.status === 'failed' && (
        <p role="alert" className="mb-8 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {`The run failed: ${run.error ?? 'unknown error'}`}
        </p>
      )}

      <Section title="Learning curve" description="Same exam every round. Cold is before any training; trained is after the round's lessons.">
        {rounds.length ? (
          <LearningCurve rounds={rounds} personaCount={run.persona_count} />
        ) : (
          <Empty>{active ? 'Generating personas and the first course from the training document…' : 'No rounds ran.'}</Empty>
        )}
      </Section>

      {latestDone && (
        <>
          <Section title="By objective" description="Red means the cohort still averages under 70% after training. Deltas compare with the previous round.">
            <ObjectiveMatrix objectives={objectives} rounds={rounds} />
          </Section>

          <Section title="What the course learned" description="After each round the generator reads the failures, segments and habits, then rewrites the lessons.">
            <InsightLog rounds={rounds} />
          </Section>

          <Section title={`Who struggles · round ${latestDone.round}`} description="Trained score by persona segment, weakest first.">
            <SegmentBreakdown round={latestDone} />
          </Section>

          {strugglers?.length ? (
            <Section title="Lowest scorers" description="Grader notes on what each persona still got wrong after training.">
              <ul className="flex flex-col divide-y rounded-lg border bg-card">
                {strugglers.map((t) => {
                  const p = t.sim_personas as unknown as { name: string; profile: PersonaProfile } | null
                  const notes = (t.notes ?? []) as { objective_id: string; note: string }[]
                  return (
                    <li key={t.id} className="flex flex-col gap-1.5 px-4 py-3 text-sm">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-medium">{p?.name}</span>
                        <span className="font-mono text-xs tabular-nums text-muted-foreground">
                          {pct(t.cold_score)} → <span className="text-foreground">{pct(t.trained_score)}</span>
                        </span>
                      </div>
                      {p && (
                        <p className="text-xs text-muted-foreground">
                          {`${p.profile.experience} · ${p.profile.attention} · ${p.profile.learning} · ${p.profile.language} · habit: ${p.profile.habit}`}
                        </p>
                      )}
                      {notes.length > 0 && (
                        <ul className="flex flex-col gap-0.5">
                          {notes.map((n, i) => (
                            <li key={i} className="text-pretty leading-relaxed">
                              <span className="font-mono text-xs text-muted-foreground">{n.objective_id} </span>
                              {n.note}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  )
                })}
              </ul>
            </Section>
          ) : null}
        </>
      )}

      {latest && (
        <Section title={`Course · round ${latest.round}`} description="The lessons and fixed exam items this round used.">
          <LessonList curriculum={latest.curriculum} />
        </Section>
      )}
    </>
  )
}
