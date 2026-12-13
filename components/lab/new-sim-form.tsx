'use client'

import { useActionState, useState } from 'react'
import { startSimulation, type SimFormState } from '@/app/(dash)/lab/actions'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type ScenarioOption = { slug: string; title: string; category: string; task: string; objectiveCount: number }

const COHORTS = [10, 50, 100, 250, 500, 1000]
const BATCH = 8

export function NewSimForm({ scenarios }: { scenarios: ScenarioOption[] }) {
  const [state, action, pending] = useActionState<SimFormState, FormData>(startSimulation, null)
  const [scenario, setScenario] = useState(scenarios[0]?.slug ?? 'custom')
  const [personas, setPersonas] = useState(100)
  const [rounds, setRounds] = useState(3)
  const modelCalls = rounds * (Math.ceil(personas / BATCH) * 2 + 1) + 2

  return (
    <form action={action} className="flex flex-col gap-6 rounded-lg border bg-card p-4 md:p-6">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-sm font-medium">Scenario</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {[...scenarios, { slug: 'custom', title: 'Custom', category: 'Your SOP', task: 'Paste any training document and job task.', objectiveCount: 0 }].map((s) => (
            <label
              key={s.slug}
              className={cn(
                'flex cursor-pointer flex-col gap-1 rounded-md border p-3 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                scenario === s.slug ? 'border-primary bg-primary/5' : 'hover:bg-muted/50',
              )}
            >
              <input type="radio" name="scenario" value={s.slug} checked={scenario === s.slug} onChange={() => setScenario(s.slug)} className="sr-only" />
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{s.title}</span>
                <span className="font-mono text-xs text-muted-foreground">{s.category}</span>
              </span>
              <span className="text-pretty leading-relaxed text-muted-foreground">{s.task}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {scenario === 'custom' && (
        <div className="grid gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Title</span>
            <input name="title" required maxLength={80} placeholder="Front-desk check-in" className="h-9 rounded-md border bg-background px-3" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Job task</span>
            <input name="task" required maxLength={400} placeholder="Check in a hotel guest and resolve a booking mismatch." className="h-9 rounded-md border bg-background px-3" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm md:col-span-2">
            <span className="font-medium">Training document</span>
            <textarea name="source_md" required minLength={200} maxLength={20000} rows={8} placeholder="Paste the SOP, handbook section, or conventions doc (Markdown is fine)." className="rounded-md border bg-background p-3 font-mono text-xs leading-relaxed" />
            <span className="text-xs text-muted-foreground">Objectives and exam items are derived from this document.</span>
          </label>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Cohort size</legend>
          <div className="flex flex-wrap gap-1.5">
            {COHORTS.map((n) => (
              <label key={n} className={cn('cursor-pointer rounded-md border px-3 py-1.5 font-mono text-sm tabular-nums has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring', personas === n ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted/50')}>
                <input type="radio" name="persona_count" value={n} checked={personas === n} onChange={() => setPersonas(n)} className="sr-only" />
                {n}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Rounds of train → test → revise</legend>
          <div className="flex flex-wrap gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className={cn('cursor-pointer rounded-md border px-3 py-1.5 font-mono text-sm tabular-nums has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring', rounds === n ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted/50')}>
                <input type="radio" name="rounds" value={n} checked={rounds === n} onChange={() => setRounds(n)} className="sr-only" />
                {n}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-pretty text-xs leading-relaxed text-muted-foreground">
          {`${personas} personas × ${rounds} round${rounds === 1 ? '' : 's'} ≈ ${modelCalls.toLocaleString()} model calls. Each persona sits the same exam cold and after training; lessons are rewritten between rounds.`}
        </p>
        <Button type="submit" disabled={pending} className="shrink-0">
          {pending ? 'Starting…' : 'Run simulation'}
        </Button>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
    </form>
  )
}
