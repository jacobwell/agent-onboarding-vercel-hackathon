'use client'

import { useState } from 'react'
import { ChevronRight, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { WindowFrame } from './window-frame'

const ROLES = ['Builder', 'Reviewer', 'Planner', 'Triage', 'Docs'] as const
const LEVELS = ['Intern', 'Junior', 'Mid', 'Senior'] as const

const DEPARTMENTS = {
  all: { label: 'All org', offset: 0, size: 1 },
  platform: { label: 'Platform', offset: 3, size: 0.3 },
  product: { label: 'Product', offset: -2, size: 0.28 },
  support: { label: 'Support', offset: 1, size: 0.2 },
  data: { label: 'Data', offset: -4, size: 0.16 },
} as const

type DeptKey = keyof typeof DEPARTMENTS

const BASE_SCORE: number[][] = [
  [58, 66, 79, 84],
  [69, 71, 80, 82],
  [61, 72, 76, 88],
  [64, 74, 83, 76],
  [55, 72, 76, 74],
]

const BASE_AGENTS: number[][] = [
  [9, 15, 42, 21],
  [14, 12, 30, 15],
  [6, 6, 12, 6],
  [6, 12, 9, 9],
  [3, 9, 18, 9],
]

const NOTES: Record<string, string> = {
  low: 'Interns keep skipping the escalation step. The analyst suggests moving the rule into lesson 1 and adding a worked example.',
  mid: 'Passing, but slow on edge cases. One more scenario quiz on rollback paths should lift this slice.',
  high: 'Ready for more trust. Consider widening this slice’s permissions on Board.',
}

function letter(score: number) {
  if (score >= 90) return 'A'
  if (score >= 80) return 'B'
  if (score >= 70) return 'C'
  if (score >= 60) return 'D'
  return 'F'
}

function tone(score: number) {
  if (score >= 85) return 'bg-primary text-primary-foreground'
  if (score >= 75) return 'bg-primary/60 text-primary-foreground'
  if (score >= 68) return 'bg-primary/20 text-foreground'
  if (score >= 60) return 'bg-destructive/25 text-foreground'
  return 'bg-destructive text-primary-foreground'
}

function cell(dept: DeptKey, r: number, l: number) {
  const d = DEPARTMENTS[dept]
  const wobble = dept === 'all' ? 0 : ((r * 7 + l * 3 + d.offset * 5) % 7) - 3
  const score = Math.max(40, Math.min(97, BASE_SCORE[r][l] + d.offset + wobble))
  const agents = Math.max(1, Math.round(BASE_AGENTS[r][l] * d.size))
  const pips = score < 62 ? Math.max(1, Math.round(agents / 3)) : score < 68 ? 1 : 0
  return { score, agents, pips }
}

export function EyeShowcase() {
  const [dept, setDept] = useState<DeptKey>('all')
  const [sel, setSel] = useState<[number, number]>([0, 0])
  const [r, l] = sel
  const picked = cell(dept, r, l)
  const note = picked.score < 68 ? NOTES.low : picked.score < 85 ? NOTES.mid : NOTES.high

  return (
    <WindowFrame title="app.firstday.dev/eye" className="w-full">
      <div className="flex flex-col gap-4 p-4 md:p-5">
        <div role="group" aria-label="Department" className="flex flex-wrap gap-1.5">
          {(Object.keys(DEPARTMENTS) as DeptKey[]).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={dept === k}
              onClick={() => setDept(k)}
              className={cn(
                'rounded-md border px-2.5 py-1 text-xs transition-colors',
                dept === k ? 'border-primary bg-primary/10 font-medium text-primary' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {DEPARTMENTS[k].label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-1 text-xs">
              <caption className="sr-only">Average score by role and seniority for {DEPARTMENTS[dept].label}</caption>
              <thead>
                <tr>
                  <th scope="col" className="sr-only">
                    Role
                  </th>
                  {LEVELS.map((lv) => (
                    <th key={lv} scope="col" className="pb-1 text-center font-mono font-normal text-muted-foreground">
                      {lv}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROLES.map((role, ri) => (
                  <tr key={role}>
                    <th scope="row" className="whitespace-nowrap pr-2 text-left font-medium">
                      {role}
                    </th>
                    {LEVELS.map((lv, li) => {
                      const c = cell(dept, ri, li)
                      const active = ri === r && li === l
                      return (
                        <td key={lv} className="p-0">
                          <button
                            type="button"
                            onClick={() => setSel([ri, li])}
                            aria-pressed={active}
                            aria-label={`${role}, ${lv}: grade ${letter(c.score)}, ${c.score}%, ${c.agents} agents`}
                            className={cn(
                              'flex h-11 w-full min-w-12 flex-col items-center justify-center rounded-md font-mono transition-shadow',
                              tone(c.score),
                              active && 'ring-2 ring-foreground ring-offset-2 ring-offset-card',
                            )}
                          >
                            <span className="text-sm font-semibold">{letter(c.score)}</span>
                            <span className="text-[10px] opacity-80">{c.score}%</span>
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-4 rounded-lg border bg-background p-4" aria-live="polite">
            <nav aria-label="Slice" className="flex flex-wrap items-center gap-1 font-mono text-[11px] text-muted-foreground">
              <span>{DEPARTMENTS[dept].label}</span>
              <ChevronRight className="size-3" aria-hidden />
              <span>{ROLES[r].toLowerCase()}</span>
              <ChevronRight className="size-3" aria-hidden />
              <span className="text-foreground">{LEVELS[l].toLowerCase()}</span>
            </nav>
            <dl className="grid grid-cols-3 gap-3">
              {[
                { k: 'Agents', v: picked.agents },
                { k: 'Grade', v: `${letter(picked.score)} · ${picked.score}%` },
                { k: 'On PIP', v: picked.pips },
              ].map((s) => (
                <div key={s.k} className="flex flex-col gap-1">
                  <dt className="text-[11px] text-muted-foreground">{s.k}</dt>
                  <dd
                    className={cn(
                      'font-mono text-base font-semibold',
                      s.k === 'On PIP' && picked.pips > 0 && 'text-destructive',
                    )}
                  >
                    {s.v}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="flex gap-2 border-t pt-3 text-sm">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <p className="text-pretty leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">Analyst agent: </span>
                {note}
              </p>
            </div>
          </div>
        </div>
      </div>
    </WindowFrame>
  )
}
