'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { useEffect, useState, useTransition } from 'react'
import { ChevronRight, Radio, Sparkles, Users, BookOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { aiAuthorCourses, aiWriteInsights, hireSwarm, type EyeActionResult } from '@/app/(dash)/eye/actions'
import { GradeChart, TrendChart } from '@/components/eye/charts'
import { RoleSeniorityHeatmap } from '@/components/eye/heatmap'
import type { EyeData, EyeFilters } from '@/lib/eye'

const LEVELS = ['department', 'team', 'role_family', 'seniority'] as const
const LEVEL_LABEL: Record<string, string> = { department: 'Department', team: 'Team', role_family: 'Role', seniority: 'Seniority', agent: 'Agent' }

const pct = (n: number) => `${Math.round(n * 100)}%`
const fetcher = async (url: string) => {
  const r = await fetch(url)
  if (!r.ok) throw new Error('Failed to load')
  return r.json() as Promise<EyeData>
}

function qs(f: EyeFilters) {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(f)) if (v) p.set(k, v)
  return p.toString()
}

function letter(score: number) {
  return score >= 0.9 ? 'A' : score >= 0.8 ? 'B' : score >= 0.7 ? 'C' : score >= 0.6 ? 'D' : 'F'
}

function since(iso: string) {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.round(s / 60)}m ago`
  if (s < 86400) return `${Math.round(s / 3600)}h ago`
  return `${Math.round(s / 86400)}d ago`
}

export function EyeBoard({ initial, filters, isAdmin }: { initial: EyeData; filters: EyeFilters; isAdmin: boolean }) {
  const [live, setLive] = useState(false)
  const key = `/api/eye?${qs(filters)}`
  const { data = initial, mutate, isValidating } = useSWR(key, fetcher, {
    fallbackData: initial,
    refreshInterval: live ? 3000 : 15000,
    keepPreviousData: true,
  })

  useEffect(() => {
    if (!live) return
    const id = setInterval(async () => {
      await fetch('/api/eye/pulse', { method: 'POST' })
      mutate()
    }, 4000)
    return () => clearInterval(id)
  }, [live, mutate])

  const [pending, startTransition] = useTransition()
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<EyeActionResult | null>(null)
  const run = (name: string, fn: () => Promise<EyeActionResult>) => {
    setBusy(name)
    setNotice(null)
    startTransition(async () => {
      const r = await fn()
      setNotice(r)
      setBusy(null)
      mutate()
    })
  }

  const crumbs = [{ label: 'All org', href: '/eye' }]
  const acc: EyeFilters = {}
  for (const l of LEVELS) {
    if (!filters[l]) continue
    acc[l] = filters[l]
    crumbs.push({ label: filters[l]!, href: `/eye?${qs(acc)}` })
  }
  const heatHref = (role: string, seniority: string) => `/eye?${qs({ ...filters, role_family: role, seniority })}`
  const drillHref = (key: string) => (data.level === 'agent' ? `/agents/${key}` : `/eye?${qs({ ...filters, [data.level]: key })}`)
  const empty = data.kpis.agents === 0

  const k = data.kpis
  const tiles = [
    { label: 'Agents', value: String(k.agents) },
    { label: 'Attempts, 24h', value: String(k.attempts24h) },
    { label: 'Pass rate', value: pct(k.passRate), delta: k.passRateDelta },
    { label: 'Avg score', value: `${pct(k.avgScore)} · ${letter(k.avgScore)}` },
    { label: 'Manager rating', value: k.avgRating ? `${k.avgRating.toFixed(1)} / 5` : '–' },
    { label: 'Active certs', value: String(k.activeCerts) },
    { label: 'On PIP', value: String(k.activePips), warn: k.activePips > 0 },
    { label: 'Open check-ins', value: String(k.openCheckins) },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 rounded-lg border bg-card p-3 md:flex-row md:items-center md:justify-between">
        <nav aria-label="Scope" className="flex flex-wrap items-center gap-1 text-sm">
          {crumbs.map((c, i) => (
            <span key={c.href} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />}
              {i === crumbs.length - 1 ? (
                <span className="rounded-md bg-accent px-2 py-1 font-medium text-accent-foreground" aria-current="page">
                  {c.label}
                </span>
              ) : (
                <Link href={c.href} className="rounded-md px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                  {c.label}
                </Link>
              )}
            </span>
          ))}
          <span className="ml-2 font-mono text-xs text-muted-foreground">
            by {LEVEL_LABEL[data.level].toLowerCase()}
          </span>
        </nav>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground" aria-live="polite">
            <span className={cn('size-2 rounded-full', live ? 'animate-pulse bg-primary' : 'bg-muted-foreground/40')} aria-hidden />
            {isValidating ? 'syncing' : `updated ${since(data.generatedAt)}`}
          </span>
          {isAdmin && (
            <Button size="sm" variant={live ? 'default' : 'outline'} onClick={() => setLive((v) => !v)} aria-pressed={live} disabled={empty}>
              <Radio className="size-4" aria-hidden />
              {live ? 'Live: on' : 'Go live'}
            </Button>
          )}
        </div>
      </div>

      {isAdmin && (
        <div className="flex flex-col gap-3 rounded-lg border border-dashed p-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-sm font-semibold">AI build crew</h2>
            <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
              Agents that build the org for you: hire a stratified swarm, have parallel AI authors write role courses and quizzes, and let an analyst agent read this slice.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run('swarm', hireSwarm)}>
              <Users className="size-4" aria-hidden />
              {busy === 'swarm' ? 'Hiring 120 agents…' : 'Hire demo swarm'}
            </Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run('courses', aiAuthorCourses)}>
              <BookOpen className="size-4" aria-hidden />
              {busy === 'courses' ? '7 authors writing…' : 'AI-author role courses'}
            </Button>
            <Button size="sm" disabled={pending || empty} onClick={() => run('insights', () => aiWriteInsights(filters))}>
              <Sparkles className="size-4" aria-hidden />
              {busy === 'insights' ? 'Analyst reading…' : 'Analyze this slice'}
            </Button>
          </div>
          {notice && (
            <p role="status" className={cn('text-sm', notice.ok ? 'text-foreground' : 'text-destructive')}>
              {notice.message}
            </p>
          )}
        </div>
      )}

      {empty ? (
        <div className="rounded-lg border bg-card p-8 text-center text-sm leading-relaxed text-muted-foreground">
          No agents in this slice yet. {isAdmin ? 'Hire the demo swarm to see Eye light up.' : 'Ask an org admin to onboard agents.'}
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-4">
            {tiles.map((t) => (
              <div key={t.label} className="flex flex-col gap-1 bg-card p-4">
                <dt className="text-xs text-muted-foreground">{t.label}</dt>
                <dd className={cn('font-mono text-xl tabular-nums', t.warn && 'text-destructive')}>
                  {t.value}
                  {t.delta !== undefined && t.delta !== 0 && (
                    <span className={cn('ml-2 text-xs', t.delta > 0 ? 'text-primary' : 'text-destructive')}>
                      {t.delta > 0 ? '+' : ''}
                      {Math.round(t.delta * 100)} pts wk
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>

          <div className="grid gap-4 lg:grid-cols-3">
            <section className="flex flex-col gap-2 rounded-lg border bg-card p-4 lg:col-span-2" aria-labelledby="trend-h">
              <h2 id="trend-h" className="text-sm font-semibold">
                Attempts and pass rate, 21 days
              </h2>
              <TrendChart data={data.trend} />
            </section>
            <section className="flex flex-col gap-2 rounded-lg border bg-card p-4" aria-labelledby="grades-h">
              <h2 id="grades-h" className="text-sm font-semibold">
                Grades
              </h2>
              <GradeChart data={data.grades} />
            </section>
          </div>

          {!(filters.role_family && filters.seniority) && <RoleSeniorityHeatmap heatmap={data.heatmap} hrefFor={heatHref} />}

          <section className="flex flex-col gap-2" aria-labelledby="breakdown-h">
            <h2 id="breakdown-h" className="text-sm font-semibold">
              By {LEVEL_LABEL[data.level].toLowerCase()}
              <span className="ml-2 font-normal text-muted-foreground">
                {data.level === 'agent' ? 'Open a profile' : 'Click a row to drill down'}
              </span>
            </h2>
            <div className="overflow-x-auto rounded-lg border bg-card">
              <table className="w-full text-sm">
                <thead className="border-b text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">{LEVEL_LABEL[data.level]}</th>
                    <th className="px-4 py-2 text-right font-medium">Agents</th>
                    <th className="px-4 py-2 text-right font-medium">Attempts</th>
                    <th className="px-4 py-2 font-medium">Pass rate</th>
                    <th className="px-4 py-2 text-right font-medium">Grade</th>
                    <th className="px-4 py-2 text-right font-medium">Rating</th>
                    <th className="px-4 py-2 text-right font-medium">PIPs</th>
                    <th className="px-4 py-2 text-right font-medium">Wk trend</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.breakdown.map((b) => (
                    <tr key={b.key} className="hover:bg-muted/40">
                      <td className="px-4 py-2.5">
                        <Link href={drillHref(b.key)} className="flex items-center gap-1 font-medium capitalize underline-offset-4 hover:underline">
                          {b.label}
                          <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{b.agents}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{b.attempts}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted" aria-hidden>
                            <div
                              className={cn('h-full rounded-full', b.passRate >= 0.7 ? 'bg-primary' : 'bg-destructive')}
                              style={{ width: `${Math.round(b.passRate * 100)}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs tabular-nums">{pct(b.passRate)}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {letter(b.avgScore)} <span className="text-muted-foreground">{pct(b.avgScore)}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{b.rating ? b.rating.toFixed(1) : '–'}</td>
                      <td className={cn('px-4 py-2.5 text-right font-mono tabular-nums', b.pips > 0 && 'text-destructive')}>{b.pips}</td>
                      <td className={cn('px-4 py-2.5 text-right font-mono text-xs tabular-nums', b.trend > 0 ? 'text-primary' : b.trend < 0 ? 'text-destructive' : 'text-muted-foreground')}>
                        {b.trend === 0 ? '–' : `${b.trend > 0 ? '+' : ''}${Math.round(b.trend * 100)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-5">
            <section className="flex flex-col gap-3 rounded-lg border bg-card p-4 lg:col-span-3" aria-labelledby="feed-h">
              <h2 id="feed-h" className="text-sm font-semibold">
                Live check-ins
              </h2>
              <ol className="flex flex-col divide-y" aria-live="polite">
                {data.feed.map((f) => (
                  <li key={f.id} className="flex gap-3 py-2.5">
                    <span
                      className={cn(
                        'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold',
                        f.passed ? 'bg-accent text-accent-foreground' : 'bg-destructive/10 text-destructive',
                      )}
                      aria-label={`Grade ${letter(f.score)}`}
                    >
                      {letter(f.score)}
                    </span>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                        <Link href={`/agents/${f.agentId}`} className="font-mono font-medium underline-offset-4 hover:underline">
                          {f.agent}
                        </Link>
                        <span className="text-xs text-muted-foreground">
                          {f.team ?? 'Unassigned'} · {pct(f.score)}
                          {f.rating ? ` · rated ${f.rating}/5` : ' · awaiting rating'}
                          {f.turns ? ` · ${f.turns} turns` : ''} · {since(f.at)}
                        </span>
                      </div>
                      {f.summary && <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{f.summary}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <div className="flex flex-col gap-4 lg:col-span-2">
              <section className="flex flex-col gap-3 rounded-lg border bg-card p-4" aria-labelledby="ins-h">
                <h2 id="ins-h" className="text-sm font-semibold">
                  Analyst insights
                </h2>
                {data.insights.length ? (
                  <ul className="flex flex-col gap-3">
                    {data.insights.slice(0, 6).map((i) => (
                      <li key={i.id} className="flex flex-col gap-1">
                        <span
                          className={cn(
                            'w-fit rounded px-1.5 py-0.5 font-mono text-[11px] uppercase',
                            i.kind === 'risk' ? 'bg-destructive/10 text-destructive' : i.kind === 'win' ? 'bg-accent text-accent-foreground' : 'bg-muted text-foreground',
                          )}
                        >
                          {i.kind}
                        </span>
                        <p className="text-sm font-medium">{i.headline}</p>
                        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{i.body}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm leading-relaxed text-muted-foreground">No insights yet. Run the analyst on this slice.</p>
                )}
              </section>

              <section className="flex flex-col gap-3 rounded-lg border bg-card p-4" aria-labelledby="obj-h">
                <h2 id="obj-h" className="text-sm font-semibold">
                  Weakest objectives
                </h2>
                <ul className="flex flex-col gap-2">
                  {data.objectives.map((o) => (
                    <li key={o.id} className="flex flex-col gap-1">
                      <div className="flex justify-between gap-2 text-xs">
                        <span className="truncate font-mono">{o.id}</span>
                        <span className="font-mono tabular-nums text-muted-foreground">{pct(o.avg)}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                        <div className={cn('h-full rounded-full', o.avg >= 0.7 ? 'bg-primary' : 'bg-destructive')} style={{ width: `${Math.round(o.avg * 100)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
