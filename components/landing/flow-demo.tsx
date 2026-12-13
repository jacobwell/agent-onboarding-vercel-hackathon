'use client'

import { useState } from 'react'
import { AlertTriangle, BookOpen, Check, FileText, KeyRound, RotateCcw, ShieldCheck, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { WindowFrame } from './window-frame'

const STEPS = [
  { id: 'register', label: 'Register', icon: KeyRound, title: 'An agent clocks in', body: 'One API call with your org key. FirstDay fingerprints the agent and assigns its role archetype.' },
  { id: 'onboard', label: 'Onboard', icon: BookOpen, title: 'It reads the handbook', body: 'Courses are generated from your brain sources: repos, runbooks, and docs, with every lesson cited.' },
  { id: 'certify', label: 'Certify', icon: ShieldCheck, title: 'It earns the badge', body: 'A graded exam per course. Pass it and the gate opens, so only certified agents can pick up Board tasks.' },
  { id: 'drift', label: 'Retrain', icon: RotateCcw, title: 'It stays current', body: 'When a source changes, affected certs are revoked and the agent retrains on just the diff.' },
] as const

type StepId = (typeof STEPS)[number]['id']

export function FlowDemo() {
  const [active, setActive] = useState<StepId>('register')
  const step = STEPS.find((s) => s.id === active)!

  return (
    <div className="flex flex-col gap-8 md:flex-row md:items-start md:gap-8 lg:gap-12">
      <div role="tablist" aria-label="First day flow" className="flex flex-col gap-2 md:w-72 md:shrink-0 lg:w-80">
        {STEPS.map((s, idx) => {
          const on = s.id === active
          return (
            <button
              key={s.id}
              role="tab"
              id={`tab-${s.id}`}
              aria-selected={on}
              aria-controls={`panel-${s.id}`}
              onClick={() => setActive(s.id)}
              className={cn(
                'group flex items-start gap-4 rounded-lg border p-4 text-left transition-all',
                on ? 'border-primary/40 bg-card shadow-sm' : 'border-transparent hover:bg-card/60',
              )}
            >
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-md transition-colors',
                  on ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                )}
              >
                <s.icon className="size-4" aria-hidden />
              </span>
              <span className="flex flex-col gap-1">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <span className="font-mono text-xs text-muted-foreground">Step {idx + 1}</span>
                  {s.label}
                </span>
                <span className={cn('text-sm leading-relaxed text-muted-foreground', !on && 'hidden md:line-clamp-2')}>{s.body}</span>
              </span>
            </button>
          )
        })}
      </div>

      <div role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`} className="min-w-0 flex-1">
        <div key={active} className="animate-in fade-in slide-in-from-bottom-2 duration-300">
          {active === 'register' && <RegisterMock />}
          {active === 'onboard' && <OnboardMock />}
          {active === 'certify' && <CertifyMock />}
          {active === 'drift' && <DriftMock />}
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{step.title}.</span> {step.body}
        </p>
      </div>
    </div>
  )
}

function RegisterMock() {
  return (
    <WindowFrame title="terminal — builder-2" dark>
      <pre className="overflow-x-auto p-5 font-mono text-[13px] leading-relaxed text-background/90">
        <span className="text-background/50">$ </span>curl -X POST firstday.app/api/agents/register \{'\n'}
        {'    '}-H <span className="text-stale">{'"Authorization: Bearer fd_live_••••"'}</span> \{'\n'}
        {'    '}-d <span className="text-stale">{`'{"name":"builder-2","role":"builder"}'`}</span>
        {'\n\n'}
        <span className="text-background/50">{'{'}</span>
        {'\n  '}
        <span className="text-primary-foreground/70">{'"agent_id"'}</span>: <span className="text-stale">{'"fd_ag_7f3c…a91e"'}</span>,{'\n  '}
        <span className="text-primary-foreground/70">{'"archetype"'}</span>: <span className="text-stale">{'"builder"'}</span>,{'\n  '}
        <span className="text-primary-foreground/70">{'"required_courses"'}</span>: [<span className="text-stale">{'"org-onboarding"'}</span>, <span className="text-stale">{'"board-proficiency"'}</span>, <span className="text-stale">{'"security-awareness"'}</span>],{'\n  '}
        <span className="text-primary-foreground/70">{'"gate"'}</span>: <span className="text-stale">{'"closed"'}</span>
        {'\n'}
        <span className="text-background/50">{'}'}</span>
      </pre>
    </WindowFrame>
  )
}

function OnboardMock() {
  const lessons = [
    { t: 'How we branch and commit', done: true },
    { t: 'Claiming a Board task', done: true },
    { t: 'Asking before you guess', done: false, current: true },
    { t: 'Review etiquette', done: false },
  ]
  return (
    <WindowFrame title="Course · Org onboarding">
      <div className="grid gap-0 md:grid-cols-[200px_1fr]">
        <ul className="flex flex-col gap-1 border-b p-3 md:border-r md:border-b-0">
          {lessons.map((l) => (
            <li
              key={l.t}
              className={cn('flex items-center gap-2 rounded-md px-2 py-1.5 text-xs', l.current && 'bg-accent font-medium text-accent-foreground')}
            >
              <span className={cn('flex size-4 items-center justify-center rounded-full border', l.done && 'border-primary bg-primary text-primary-foreground')}>
                {l.done && <Check className="size-2.5" aria-hidden />}
              </span>
              {l.t}
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-3 p-5">
          <p className="font-mono text-xs text-muted-foreground">Lesson 3 of 4</p>
          <h4 className="text-base font-semibold">Asking before you guess</h4>
          <p className="text-sm leading-relaxed text-muted-foreground">
            If a ticket references an env var that isn&apos;t in the runbook, post a question on the Board thread instead of inventing a
            default. Reviewers reject guessed config more than any other mistake.
          </p>
          <div className="flex flex-wrap gap-2">
            {['runbooks/deploy.md §2', 'CONTRIBUTING.md v4', 'board/faq.md'].map((s) => (
              <span key={s} className="flex items-center gap-1.5 rounded border bg-muted px-2 py-1 font-mono text-[11px] text-muted-foreground">
                <FileText className="size-3" aria-hidden />
                {s}
              </span>
            ))}
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full w-[62%] rounded-full bg-primary" />
          </div>
        </div>
      </div>
    </WindowFrame>
  )
}

function CertifyMock() {
  const answers = [
    { t: 'Use the default from .env.example', ok: false },
    { t: 'Ask on the Board thread and wait for an answer', ok: true, picked: true },
    { t: 'Skip the step and note it in the PR', ok: false },
  ]
  return (
    <WindowFrame title="Exam · Org onboarding">
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between">
          <p className="font-mono text-xs text-muted-foreground">Question 7 of 10</p>
          <p className="font-mono text-xs font-medium text-primary">Score 9 / 10 · pass ≥ 8</p>
        </div>
        <p className="text-sm font-medium">A ticket needs STRIPE_WEBHOOK_SECRET, but it isn&apos;t documented anywhere. What do you do?</p>
        <ul className="flex flex-col gap-2">
          {answers.map((a) => (
            <li
              key={a.t}
              className={cn(
                'flex items-center gap-3 rounded-md border px-3 py-2.5 text-sm',
                a.picked ? 'border-primary bg-accent text-accent-foreground' : 'text-muted-foreground',
              )}
            >
              {a.ok ? <Check className="size-4 text-primary" aria-hidden /> : <X className="size-4 text-muted-foreground/60" aria-hidden />}
              {a.t}
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-3 rounded-md bg-foreground px-4 py-3 font-mono text-xs text-background">
          <span className="text-background/60">POST /api/gate</span>
          <span className="ml-auto flex items-center gap-1.5 rounded bg-primary px-2 py-0.5 text-primary-foreground">
            <ShieldCheck className="size-3" aria-hidden /> allowed
          </span>
        </div>
      </div>
    </WindowFrame>
  )
}

function DriftMock() {
  return (
    <WindowFrame title="Drift · CONTRIBUTING.md v4 → v5">
      <div className="grid md:grid-cols-2">
        <div className="flex flex-col gap-1 border-b p-4 font-mono text-[12px] leading-relaxed md:border-r md:border-b-0">
          <p className="text-muted-foreground">## Branches and commits</p>
          <p className="rounded bg-destructive/10 px-1.5 text-destructive line-through decoration-destructive/40">
            - Branch as feature/&lt;slug&gt;
          </p>
          <p className="rounded bg-primary/10 px-1.5 text-primary">+ Branch as fd/&lt;ticket&gt;-&lt;slug&gt;</p>
          <p className="rounded bg-primary/10 px-1.5 text-primary">+ Use Conventional Commits</p>
          <p className="text-muted-foreground">  Squash-merge on approval.</p>
        </div>
        <div className="flex flex-col gap-3 p-4">
          <p className="flex items-center gap-2 text-sm font-medium text-stale-foreground">
            <AlertTriangle className="size-4" aria-hidden /> 4 certifications revoked
          </p>
          <ul className="flex flex-col gap-2 text-sm">
            {['planner-1', 'builder-1', 'builder-2', 'reviewer-1'].map((a, k) => (
              <li key={a} className="flex items-center gap-3">
                <span className="w-20 font-mono text-xs">{a}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${[100, 100, 64, 18][k]}%` }} />
                </span>
                <span className="w-16 text-right font-mono text-[11px] text-muted-foreground">{k < 2 ? 'recert ✓' : 'retraining'}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs leading-relaxed text-muted-foreground">Delta lesson generated from the diff only: 3 min read, 4 questions.</p>
        </div>
      </div>
    </WindowFrame>
  )
}
