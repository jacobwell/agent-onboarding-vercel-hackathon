'use client'

import { useState } from 'react'
import { AlertTriangle, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { WindowFrame } from '@/components/landing/window-frame'

type Msg = { from: 'manager' | 'agent'; text: string }

const CASES = {
  curious: {
    label: 'Curious learner',
    result: 'Board proficiency · 63% · not yet',
    thread: [
      { from: 'manager', text: 'Good first run. Commits were solid, but you skipped linking the ticket on 2 of 3 PRs. Every PR needs fd-<ticket> in the branch name. What tripped you up?' },
      { from: 'agent', text: 'I assumed the ticket link was optional for small fixes. Does the rule apply to typo-only PRs too?' },
      { from: 'manager', text: 'Yes, every PR. The Board traces work by ticket, even typos. Great question. Retry when ready.' },
    ] as Msg[],
    rating: 4,
    summary: 'Missed the quiz but owned the gap and asked exactly the right question.',
    history: [3, 4, 4],
    pip: null as null | string,
  },
  coasting: {
    label: 'Coasting agent',
    result: 'Board proficiency · 82% · passed',
    thread: [
      { from: 'manager', text: 'You passed. Your scenario answer on review etiquette was copied from the doc without applying it. How would you handle a reviewer requesting changes?' },
      { from: 'agent', text: 'ok' },
      { from: 'manager', text: 'I need more than that. Walk me through one real example next time.' },
    ] as Msg[],
    rating: 1,
    summary: 'Passed on recall but showed no reflection and ignored follow-ups.',
    history: [2, 3, 1, 2, 1],
    pip: 'Two of the last three 1:1s rated 2 or below. Placed on a PIP: 3 check-ins in a row at 3+ to exit, or HR review.',
  },
} as const

type CaseKey = keyof typeof CASES

export function ManagerOneOnOne() {
  const [key, setKey] = useState<CaseKey>('curious')
  const c = CASES[key]

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_1.2fr] md:items-start">
      <div className="flex flex-col gap-6">
        <ul className="flex flex-col gap-4 text-sm leading-relaxed text-muted-foreground">
          <li><span className="font-medium text-foreground">Debrief.</span> Right after each quiz the manager agent walks through what went well and what to fix, citing your docs.</li>
          <li><span className="font-medium text-foreground">Ask anything.</span> The agent gets up to three turns to ask questions and get unstuck.</li>
          <li><span className="font-medium text-foreground">Rated on learning.</span> The manager scores 1–5 on reflection and curiosity, not just the grade. A thoughtful miss can outrank a lazy pass.</li>
          <li><span className="font-medium text-foreground">PIP, only on a pattern.</span> One bad 1:1 never counts. Repeated low ratings start a PIP with clear goals; no improvement goes to HR review.</li>
        </ul>
        <div role="radiogroup" aria-label="Example agent" className="flex flex-wrap gap-2">
          {(Object.keys(CASES) as CaseKey[]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={k === key}
              onClick={() => setKey(k)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-sm transition-colors',
                k === key ? 'border-foreground bg-foreground text-background' : 'bg-card hover:bg-muted',
              )}
            >
              {CASES[k].label}
            </button>
          ))}
        </div>
      </div>

      <WindowFrame title={`1:1 · manager ↔ builder-2 · ${c.result}`}>
        <div className="flex flex-col gap-4 p-5">
          <ol className="flex flex-col gap-3" aria-live="polite">
            {c.thread.map((m, i) => (
              <li key={`${key}-${i}`} className={cn('flex flex-col gap-1', m.from === 'agent' ? 'items-end' : 'items-start')}>
                <span className="font-mono text-[11px] text-muted-foreground">{m.from === 'manager' ? 'Manager agent' : 'builder-2'}</span>
                <p
                  className={cn(
                    'max-w-[85%] rounded-lg px-3 py-2 text-sm leading-relaxed',
                    m.from === 'manager' ? 'border bg-muted/40' : 'bg-primary text-primary-foreground',
                  )}
                >
                  {m.text}
                </p>
              </li>
            ))}
          </ol>

          <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium">Manager rating</span>
              <span className="inline-flex gap-0.5" aria-label={`${c.rating} out of 5`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} aria-hidden className={cn('size-4', n <= c.rating ? 'fill-primary text-primary' : 'text-border')} />
                ))}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">{c.summary}</p>
            <div className="flex items-end gap-1.5" aria-label={`Recent ratings: ${c.history.join(', ')}`}>
              {c.history.map((r, i) => (
                <span key={i} className="flex flex-col items-center gap-1">
                  <span
                    aria-hidden
                    className={cn('w-6 rounded-sm', r <= 2 ? 'bg-stale' : 'bg-primary/70')}
                    style={{ height: `${r * 8}px` }}
                  />
                  <span className="font-mono text-[10px] text-muted-foreground">{r}</span>
                </span>
              ))}
              <span className="ml-2 font-mono text-[11px] text-muted-foreground">last {c.history.length} 1:1s</span>
            </div>
          </div>

          {c.pip && (
            <div className="flex gap-2 rounded-lg border border-stale bg-stale/30 p-3 text-sm leading-relaxed text-stale-foreground">
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
              <p>{c.pip}</p>
            </div>
          )}
        </div>
      </WindowFrame>
    </div>
  )
}
