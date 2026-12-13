import { pct } from '@/lib/dashboard'
import type { Curriculum, Insight, ObjectiveScore } from '@/lib/sim/engine'
import type { SimObjective } from '@/lib/sim/scenarios'
import { cn } from '@/lib/utils'

export type RoundRow = {
  id: string
  round: number
  status: string
  trials_done: number
  cold_score: number | null
  trained_score: number | null
  cold_pass_rate: number | null
  trained_pass_rate: number | null
  per_objective: Record<string, ObjectiveScore & { lift: number }> | null
  by_segment: Record<string, Record<string, { n: number; cold: number; trained: number }>> | null
  insights: Insight[] | null
  curriculum: Curriculum
}

function Bar({ value, tone }: { value: number | null; tone: 'cold' | 'trained' }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-sm bg-muted">
      <div
        className={cn('h-full rounded-sm', tone === 'cold' ? 'bg-muted-foreground/40' : 'bg-primary')}
        style={{ width: `${Math.round((value ?? 0) * 100)}%` }}
      />
    </div>
  )
}

export function LearningCurve({ rounds, personaCount }: { rounds: RoundRow[]; personaCount: number }) {
  return (
    <ol className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {rounds.map((r) => {
        const live = r.status === 'running'
        return (
          <li key={r.id} className="flex flex-col gap-3 rounded-lg border bg-card p-4">
            <div className="flex items-baseline justify-between">
              <h3 className="font-medium">Round {r.round}</h3>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {live ? `${r.trials_done}/${personaCount} trained` : r.round === 1 ? 'original course' : 'revised course'}
              </span>
            </div>
            {live ? (
              <div className="flex flex-col gap-1.5">
                <Bar value={r.trials_done / personaCount} tone="trained" />
                <span className="text-xs text-muted-foreground">Personas taking the exam…</span>
              </div>
            ) : (
              <dl className="flex flex-col gap-2 text-sm">
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Cold</dt>
                    <dd className="font-mono tabular-nums">{pct(r.cold_score)}</dd>
                  </div>
                  <Bar value={r.cold_score} tone="cold" />
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between">
                    <dt>Trained</dt>
                    <dd className="font-mono font-medium tabular-nums">{pct(r.trained_score)}</dd>
                  </div>
                  <Bar value={r.trained_score} tone="trained" />
                </div>
                <div className="flex justify-between border-t pt-2 text-xs text-muted-foreground">
                  <dt>Pass rate (≥70%)</dt>
                  <dd className="font-mono tabular-nums">
                    {pct(r.cold_pass_rate)} → <span className="text-foreground">{pct(r.trained_pass_rate)}</span>
                  </dd>
                </div>
              </dl>
            )}
          </li>
        )
      })}
    </ol>
  )
}

export function ObjectiveMatrix({ objectives, rounds }: { objectives: SimObjective[]; rounds: RoundRow[] }) {
  const done = rounds.filter((r) => r.per_objective)
  if (!done.length) return null
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-sm">
        <thead className="border-b text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-4 py-2 font-medium">Objective</th>
            <th className="px-4 py-2 text-right font-medium">Cold</th>
            {done.map((r) => (
              <th key={r.id} className="px-4 py-2 text-right font-medium">
                R{r.round} trained
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {objectives.map((o) => {
            const first = done[0].per_objective?.[o.id]
            return (
              <tr key={o.id}>
                <td className="max-w-md px-4 py-2.5">
                  <span className="font-mono text-xs text-muted-foreground">
                    {o.id} · w{o.weight}
                  </span>
                  <p className="text-pretty leading-relaxed">{o.statement}</p>
                </td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums text-muted-foreground">{pct(first?.cold)}</td>
                {done.map((r, i) => {
                  const s = r.per_objective?.[o.id]
                  const prev = i > 0 ? done[i - 1].per_objective?.[o.id]?.trained : undefined
                  const delta = s && prev !== undefined ? s.trained - prev : null
                  return (
                    <td key={r.id} className={cn('px-4 py-2.5 text-right font-mono tabular-nums', s && s.trained < 0.7 && 'text-destructive')}>
                      {pct(s?.trained)}
                      {delta !== null && Math.abs(delta) >= 0.01 && (
                        <span className={cn('ml-1.5 text-xs', delta > 0 ? 'text-primary' : 'text-destructive')}>
                          {delta > 0 ? '+' : ''}
                          {Math.round(delta * 100)}
                        </span>
                      )}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

const SEGMENT_LABEL: Record<string, string> = { experience: 'Experience', attention: 'Attention', learning: 'Learning style', kind: 'Trainee type' }

export function SegmentBreakdown({ round }: { round: RoundRow | undefined }) {
  const segs = round?.by_segment
  if (!segs || !Object.keys(segs).length) return null
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {Object.entries(segs).map(([key, groups]) => (
        <div key={key} className="flex flex-col gap-3 rounded-lg border bg-card p-4">
          <h3 className="text-sm font-medium">{SEGMENT_LABEL[key] ?? key}</h3>
          <ul className="flex flex-col gap-2.5">
            {Object.entries(groups)
              .sort((a, b) => a[1].trained - b[1].trained)
              .map(([v, s]) => (
                <li key={v} className="grid grid-cols-[8rem_1fr_3rem] items-center gap-3 text-sm">
                  <span className="truncate capitalize">
                    {v} <span className="font-mono text-xs text-muted-foreground">n={s.n}</span>
                  </span>
                  <Bar value={s.trained} tone="trained" />
                  <span className="text-right font-mono tabular-nums">{pct(s.trained)}</span>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

export function InsightLog({ rounds }: { rounds: RoundRow[] }) {
  const withInsights = rounds.filter((r) => r.insights?.length)
  if (!withInsights.length) return null
  return (
    <ol className="flex flex-col gap-4">
      {withInsights.map((r) => (
        <li key={r.id} className="flex flex-col gap-3 rounded-lg border bg-card p-4">
          <h3 className="text-sm font-medium">
            {`After round ${r.round}`}
            <span className="ml-2 font-normal text-muted-foreground">
              {r.round === rounds.length ? 'final findings' : `fed into round ${r.round + 1}`}
            </span>
          </h3>
          <ul className="flex flex-col divide-y">
            {r.insights!.map((ins, i) => (
              <li key={i} className="grid gap-1 py-2.5 first:pt-0 last:pb-0 md:grid-cols-[6rem_1fr_1fr] md:gap-4">
                <span className="font-mono text-xs text-muted-foreground">{ins.objective_id}</span>
                <p className="text-pretty text-sm leading-relaxed">{ins.finding}</p>
                <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground">Change: </span>
                  {ins.change}
                </p>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}

export function LessonList({ curriculum }: { curriculum: Curriculum }) {
  return (
    <div className="flex flex-col divide-y rounded-lg border bg-card">
      {curriculum.lessons.map((l) => {
        const item = curriculum.items.find((i) => i.objective_id === l.objective_id)
        return (
          <details key={l.objective_id} className="group px-4 py-3">
            <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3">
              <span className="font-medium">{l.title}</span>
              <span className="font-mono text-xs text-muted-foreground">{l.objective_id}</span>
            </summary>
            <div className="flex flex-col gap-3 pt-3 text-sm">
              <p className="whitespace-pre-line text-pretty leading-relaxed">{l.content_md}</p>
              {item && (
                <div className="flex flex-col gap-1 rounded-md bg-muted/50 p-3">
                  <span className="text-xs font-medium text-muted-foreground">Exam item {item.id}</span>
                  <p className="leading-relaxed">{item.prompt}</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">Rubric: {item.rubric}</p>
                </div>
              )}
            </div>
          </details>
        )
      })}
    </div>
  )
}
