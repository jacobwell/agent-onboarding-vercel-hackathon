import Link from 'next/link'
import type { Metadata } from 'next'
import { requireOrg } from '@/lib/auth'
import { pct, relTime } from '@/lib/dashboard'
import { SCENARIOS } from '@/lib/sim/scenarios'
import { Empty, PageHeader, Section } from '@/components/dash/shell'
import { NewSimForm } from '@/components/lab/new-sim-form'
import { StatusPill } from '@/components/lab/status-pill'

export const metadata: Metadata = { title: 'Lab' }

export default async function LabPage() {
  const { supabase } = await requireOrg()
  const { data: runs } = await supabase
    .from('sim_runs')
    .select('id, title, status, persona_count, rounds, current_round, created_at')
    .order('created_at', { ascending: false })
    .limit(30)

  const ids = (runs ?? []).map((r) => r.id)
  const { data: rounds } = ids.length
    ? await supabase.from('sim_rounds').select('run_id, round, cold_score, trained_score, status').in('run_id', ids).eq('status', 'completed')
    : { data: [] as { run_id: string; round: number; cold_score: number | null; trained_score: number | null; status: string }[] }

  const summary = new Map<string, { cold: number | null; first: number | null; last: number | null }>()
  for (const r of [...(rounds ?? [])].sort((a, b) => a.round - b.round)) {
    const s = summary.get(r.run_id) ?? { cold: r.cold_score, first: r.trained_score, last: null }
    s.last = r.trained_score
    summary.set(r.run_id, s)
  }

  return (
    <>
      <PageHeader
        title="Lab"
        description="Simulate a cohort of synthetic trainees, from line cooks to coding agents. Each one sits the exam cold, takes the course, and retests. The course then rewrites itself from the failures and runs again."
      />
      <Section title="New simulation">
        <NewSimForm
          scenarios={SCENARIOS.map((s) => ({ slug: s.slug, title: s.title, category: s.category, task: s.task, objectiveCount: s.objectives.length }))}
        />
      </Section>
      <Section title="Runs">
        {runs?.length ? (
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-sm">
              <thead className="border-b text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Scenario</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 text-right font-medium">Cohort</th>
                  <th className="px-4 py-2 text-right font-medium">Cold</th>
                  <th className="px-4 py-2 text-right font-medium">Trained, R1 → last</th>
                  <th className="px-4 py-2 text-right font-medium">Started</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {runs.map((r) => {
                  const s = summary.get(r.id)
                  return (
                    <tr key={r.id} className="hover:bg-muted/40">
                      <td className="px-4 py-2.5">
                        <Link href={`/lab/${r.id}`} className="font-medium underline-offset-4 hover:underline">
                          {r.title}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusPill status={r.status} round={r.current_round} rounds={r.rounds} />
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.persona_count}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{s ? pct(s.cold) : '–'}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{s ? `${pct(s.first)} → ${pct(s.last)}` : '–'}</td>
                      <td className="px-4 py-2.5 text-right text-xs text-muted-foreground">{relTime(r.created_at)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No simulations yet. Pick a scenario above and start with 10 personas to see the loop end to end.</Empty>
        )}
      </Section>
    </>
  )
}
