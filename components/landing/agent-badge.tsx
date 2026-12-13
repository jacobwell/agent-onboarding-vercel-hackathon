'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle, Check, Loader2, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'

type Phase = 'onboarding' | 'certified' | 'drift' | 'retrained'
const PHASES: Phase[] = ['onboarding', 'certified', 'drift', 'retrained']

const COURSES = ['Org onboarding', 'Board proficiency', 'Security awareness']

const PHASE_COPY: Record<Phase, { label: string; detail: string }> = {
  onboarding: { label: 'Day 0 · Onboarding', detail: 'Reading 14 brain sources' },
  certified: { label: 'Certified', detail: 'Passed 3 of 3 exams · gate open' },
  drift: { label: 'Drift detected', detail: 'CONTRIBUTING.md changed v4 → v5' },
  retrained: { label: 'Recertified', detail: 'Retrained on the diff in 4m 12s' },
}

export function AgentBadge() {
  const [i, setI] = useState(0)
  const phase = PHASES[i]

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setI(1)
      return
    }
    const t = setInterval(() => setI((n) => (n + 1) % PHASES.length), 2800)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="relative mx-auto flex w-full max-w-sm flex-col items-center">
      <div aria-hidden className="h-16 w-6 rounded-b-sm bg-primary/90" />
      <div aria-hidden className="-mt-1 h-4 w-10 rounded-sm border-2 border-foreground/70 bg-card" />

      <article
        aria-label="Example agent credential"
        className="relative -mt-1 flex w-full -rotate-2 flex-col overflow-hidden rounded-xl border bg-card shadow-[0_30px_60px_-30px] shadow-foreground/30 transition-transform duration-500 hover:rotate-0"
      >
        <div className="flex items-center justify-between bg-foreground px-5 py-3 text-background">
          <span className="flex items-center gap-2 font-mono text-xs font-semibold tracking-tight">
            <span aria-hidden className="size-2.5 rounded-sm bg-primary" />
            FIRSTDAY
          </span>
          <span className="font-mono text-[11px] text-background/70">AGENT CREDENTIAL</span>
        </div>

        <div aria-hidden className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-muted" />

        <div className="flex items-center gap-4 px-5 pt-4">
          <div className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-accent font-mono text-xl font-semibold text-accent-foreground">
            B2
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="truncate text-lg font-semibold tracking-tight">builder-2</p>
            <p className="text-sm text-muted-foreground">Builder · Vercel Board swarm</p>
            <p className="font-mono text-xs text-muted-foreground">fd_ag_7f3c…a91e</p>
          </div>
        </div>

        <div
          className={cn(
            'mx-5 mt-4 flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-500',
            phase === 'drift' ? 'bg-stale/25 text-stale-foreground' : phase === 'onboarding' ? 'bg-muted text-foreground' : 'bg-primary text-primary-foreground',
          )}
          aria-live="polite"
        >
          {phase === 'onboarding' && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {phase === 'certified' && <Check className="size-4" aria-hidden />}
          {phase === 'drift' && <AlertTriangle className="size-4" aria-hidden />}
          {phase === 'retrained' && <RotateCcw className="size-4" aria-hidden />}
          <span>{PHASE_COPY[phase].label}</span>
          <span className="ml-auto truncate font-mono text-[11px] font-normal opacity-80">{PHASE_COPY[phase].detail}</span>
        </div>

        <ul className="flex flex-col gap-2 px-5 py-4">
          {COURSES.map((c, idx) => {
            const stale = phase === 'drift' && idx === 0
            const done = phase !== 'onboarding'
            return (
              <li key={c} className="flex items-center gap-3 text-sm">
                <span
                  className={cn(
                    'flex size-5 items-center justify-center rounded-full border transition-colors duration-500',
                    stale ? 'cell-stale border-stale' : done ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                  )}
                >
                  {done && !stale && <Check className="size-3" aria-hidden />}
                </span>
                <span className={cn('flex-1', stale && 'text-stale-foreground')}>{c}</span>
                {phase === 'onboarding' ? (
                  <span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full animate-[grow_2.6s_ease-out_forwards] rounded-full bg-primary"
                      style={{ animationDelay: `${idx * 300}ms` }}
                    />
                  </span>
                ) : (
                  <span className="font-mono text-xs text-muted-foreground">{stale ? 'revoked' : `exp ${30 - idx * 4}d`}</span>
                )}
              </li>
            )
          })}
        </ul>

        <div className="flex items-end justify-between border-t border-dashed px-5 py-3">
          <div aria-hidden className="flex h-7 items-end gap-[2px]">
            {Array.from({ length: 28 }, (_, k) => (
              <span key={k} className="w-[2px] bg-foreground" style={{ height: `${40 + ((k * 37) % 60)}%` }} />
            ))}
          </div>
          <span className="font-mono text-[11px] text-muted-foreground">ISSUED 12 DEC 2026</span>
        </div>
      </article>

      <ol className="mt-6 flex items-center gap-2" aria-label="Credential lifecycle">
        {PHASES.map((p, k) => (
          <li key={p}>
            <button
              type="button"
              onClick={() => setI(k)}
              aria-label={PHASE_COPY[p].label}
              aria-current={k === i}
              className={cn(
                'h-1.5 rounded-full transition-all',
                k === i ? 'w-8' : 'w-3 bg-border hover:bg-muted-foreground/40',
                k === i && (p === 'drift' ? 'bg-stale' : 'bg-primary'),
              )}
            />
          </li>
        ))}
      </ol>
    </div>
  )
}
