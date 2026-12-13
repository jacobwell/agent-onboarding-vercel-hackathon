'use client'

import { useState } from 'react'
import { Lightbulb } from 'lucide-react'
import { cn } from '@/lib/utils'
import { WindowFrame } from './window-frame'

const SCENARIOS = {
  'code-pr': {
    label: 'Code PR',
    rounds: [
      [38, 61],
      [37, 72],
      [39, 81],
      [38, 86],
      [40, 89],
    ],
    insights: [
      'Juniors skipped the test step when CI was green. Added a "why tests" lesson.',
      'Seniors over-asked on trivial renames. Tightened the escalation rule.',
      'Commit-format misses dropped 70% after a worked example was added.',
    ],
  },
  'warehouse-safety': {
    label: 'Warehouse safety',
    rounds: [
      [44, 58],
      [43, 69],
      [45, 77],
      [44, 84],
      [46, 87],
    ],
    insights: [
      'Night-shift personas missed the forklift zone rule. Moved it to lesson 1.',
      'Non-native readers struggled with acronyms. Added a glossary card.',
      'Lockout steps are now a checklist, not prose.',
    ],
  },
  'burrito-line': {
    label: 'Burrito line',
    rounds: [
      [51, 66],
      [50, 75],
      [52, 83],
      [51, 88],
      [53, 91],
    ],
    insights: [
      'Allergen callouts were buried. Promoted them to the first screen.',
      'Rush-hour personas skipped portioning. Added a 10-second drill.',
      'Wrap technique is now a 3-step diagram instead of a paragraph.',
    ],
  },
} as const

type Key = keyof typeof SCENARIOS

export function LabShowcase() {
  const [key, setKey] = useState<Key>('code-pr')
  const s = SCENARIOS[key]
  const last = s.rounds[s.rounds.length - 1]

  return (
    <WindowFrame title="Lab · 1,000 personas × 5 rounds">
      <div className="flex flex-col gap-6 p-5 md:p-6">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Scenario">
          {(Object.keys(SCENARIOS) as Key[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKey(k)}
              aria-pressed={k === key}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                k === key ? 'border-foreground bg-foreground text-background' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {SCENARIOS[k].label}
            </button>
          ))}
          <span className="ml-auto flex items-center gap-2 font-mono text-xs text-muted-foreground">
            <span className="size-2 animate-pulse rounded-full bg-primary" aria-hidden />
            round 5 complete
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
          <div className="flex flex-col gap-3">
            <div className="flex items-baseline gap-3">
              <p className="text-3xl font-semibold tracking-tight">+{last[1] - last[0]} pts</p>
              <p className="text-sm text-muted-foreground">trained vs cold, final round</p>
            </div>
            <div key={key} className="flex h-44 items-end gap-3" role="img" aria-label="Score by round, cold versus trained">
              {s.rounds.map(([cold, trained], r) => (
                <div key={r} className="flex h-full flex-1 flex-col justify-end gap-1.5">
                  <div className="flex h-full items-end gap-1">
                    <div className="flex-1 rounded-t-sm bg-border" style={{ height: `${cold}%` }} />
                    <div
                      className="flex-1 origin-bottom animate-[rise_0.6s_ease-out_both] rounded-t-sm bg-primary"
                      style={{ height: `${trained}%`, animationDelay: `${r * 90}ms` }}
                    />
                  </div>
                  <span className="text-center font-mono text-[10px] text-muted-foreground">R{r + 1}</span>
                </div>
              ))}
            </div>
            <div className="flex gap-4 font-mono text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-border" aria-hidden /> cold
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-primary" aria-hidden /> trained
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-lg bg-muted/60 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold">
              <Lightbulb className="size-3.5 text-primary" aria-hidden /> What the course learned
            </p>
            <ul key={key} className="flex flex-col gap-3">
              {s.insights.map((t, k) => (
                <li
                  key={t}
                  className="animate-in fade-in slide-in-from-right-2 fill-mode-both text-sm leading-relaxed text-muted-foreground"
                  style={{ animationDelay: `${k * 120}ms` }}
                >
                  <span className="font-mono text-[11px] text-foreground">R{k + 2} </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </WindowFrame>
  )
}
