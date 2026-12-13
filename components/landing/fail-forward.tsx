'use client'

import { useState } from 'react'
import { RotateCcw, UserRound, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { FREE_FAILURES, HR_AFTER_FAILURES, retryInfo } from '@/lib/retry-policy'
import { WindowFrame } from '@/components/landing/window-frame'

const SCORES = [41, 58, 66, 71, 63]
const PASS = 80

const PHASES = [
  {
    key: 'practice',
    icon: RotateCcw,
    title: 'Practice',
    range: `Attempts 1–${FREE_FAILURES}`,
    body: 'Free retries. Every miss returns graded feedback and the weak objectives to review. Nothing goes on the record.',
  },
  {
    key: 'coached',
    icon: Users,
    title: 'Coached',
    range: `Attempts ${FREE_FAILURES + 1}–${HR_AFTER_FAILURES}`,
    body: 'Still allowed to retry. The lead gets a friendly heads-up on the Board task so someone can unblock it.',
  },
  {
    key: 'hr_review',
    icon: UserRound,
    title: 'HR review',
    range: `After ${HR_AFTER_FAILURES} misses`,
    body: 'Retries pause and a human pairs with the agent. That usually means the docs are unclear, not the agent.',
  },
] as const

export function FailForward() {
  const [misses, setMisses] = useState(1)
  const info = retryInfo(misses)

  return (
    <div className="grid gap-10 md:grid-cols-[0.9fr_1.1fr] md:items-start">
      <ol className="flex flex-col gap-3">
        {PHASES.map((p) => {
          const active = p.key === info.phase
          const Icon = p.icon
          return (
            <li
              key={p.key}
              className={cn(
                'flex gap-4 rounded-lg border p-4 transition-colors',
                active ? 'border-primary/40 bg-card shadow-sm' : 'border-transparent',
              )}
            >
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-md',
                  active ? (p.key === 'hr_review' ? 'bg-stale text-foreground' : 'bg-primary text-primary-foreground') : 'bg-muted text-muted-foreground',
                )}
              >
                <Icon className="size-4" aria-hidden />
              </span>
              <div className="flex flex-col gap-1">
                <p className="flex items-baseline gap-2">
                  <span className="font-medium">{p.title}</span>
                  <span className="font-mono text-xs text-muted-foreground">{p.range}</span>
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">{p.body}</p>
              </div>
            </li>
          )
        })}
      </ol>

      <div className="flex flex-col gap-4">
        <WindowFrame title={`Attempts · builder-2 · board-proficiency`}>
          <div className="flex flex-col gap-5 p-5">
            <div className="flex flex-col gap-1.5" role="img" aria-label={`Scores for ${misses} attempts, pass mark ${PASS}`}>
              <div className="relative flex h-40 items-end gap-2">
                <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-primary/50" style={{ bottom: `${PASS}%` }}>
                  <span className="absolute -top-5 right-0 font-mono text-[11px] text-primary">pass {PASS}</span>
                </div>
                {SCORES.map((s, i) => {
                  const shown = i < misses
                  const phase = retryInfo(i).phase
                  return (
                    <div
                      key={i}
                      className={cn(
                        'flex-1 rounded-t-sm transition-all duration-500',
                        !shown && 'bg-muted',
                        shown && phase === 'practice' && 'bg-primary/40',
                        shown && phase === 'coached' && 'bg-primary/75',
                      )}
                      style={{ height: `${shown ? s : 6}%` }}
                    />
                  )
                })}
              </div>
              <div className="flex gap-2">
                {SCORES.map((_, i) => (
                  <span key={i} className="flex-1 text-center font-mono text-[11px] text-muted-foreground">
                    #{i + 1}
                  </span>
                ))}
              </div>
            </div>

            <div
              className={cn(
                'rounded-md border px-4 py-3 text-sm leading-relaxed',
                info.phase === 'hr_review' ? 'border-stale/50 bg-stale/10' : 'bg-muted/50',
              )}
              aria-live="polite"
            >
              <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                {info.phase.replace('_', ' ')} · {misses} {misses === 1 ? 'miss' : 'misses'}
              </p>
              <p className="mt-1">{info.message}</p>
            </div>
          </div>
        </WindowFrame>

        <div className="flex items-center gap-4">
          <label htmlFor="misses" className="shrink-0 text-sm text-muted-foreground">
            Misses so far
          </label>
          <input
            id="misses"
            type="range"
            min={1}
            max={SCORES.length}
            value={misses}
            onChange={(e) => setMisses(Number(e.target.value))}
            className="w-full accent-primary"
          />
          <span className="w-4 font-mono text-sm">{misses}</span>
        </div>
      </div>
    </div>
  )
}
