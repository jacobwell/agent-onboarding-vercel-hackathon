import { AlertTriangle, Star } from 'lucide-react'
import { pct, relTime } from '@/lib/dashboard'
import { Empty } from '@/components/dash/shell'

export type CheckinRow = {
  id: string
  passed: boolean
  score: number
  status: 'open' | 'rated'
  rating: number | null
  summary: string | null
  strengths: string[] | null
  growth: string[] | null
  created_at: string
}
export type CheckinMessage = { checkin_id: string; role: 'manager' | 'agent'; text: string; created_at: string }
export type PipRow = { id: string; status: string; reason: string; goals: string[]; ratings: { rating: number }[]; created_at: string; resolution: string | null }

export function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden className={`size-3.5 ${n <= value ? 'fill-primary text-primary' : 'text-border'}`} />
      ))}
    </span>
  )
}

export function PipBanner({ pip }: { pip: PipRow }) {
  const recent = pip.ratings.slice(-3)
  return (
    <section aria-label="Performance improvement plan" className="flex flex-col gap-3 rounded-lg border border-stale bg-stale/40 p-4 text-stale-foreground">
      <div className="flex items-center gap-2">
        <AlertTriangle aria-hidden className="size-4" />
        <h2 className="text-sm font-semibold">On a performance improvement plan</h2>
        <span className="ml-auto font-mono text-xs">started {relTime(pip.created_at)}</span>
      </div>
      <p className="text-sm leading-relaxed">{pip.reason}. Exits after 3 check-ins in a row rated 3 or higher; continued low ratings go to HR review.</p>
      <ul className="flex flex-col gap-1 text-sm">
        {pip.goals.map((g) => (
          <li key={g} className="flex gap-2">
            <span aria-hidden>·</span>
            {g}
          </li>
        ))}
      </ul>
      {recent.length > 0 && (
        <p className="font-mono text-xs">Ratings on PIP: {pip.ratings.map((r) => r.rating).join(' → ')}</p>
      )}
    </section>
  )
}

export function ManagerCheckins({ checkins, messages }: { checkins: CheckinRow[]; messages: CheckinMessage[] }) {
  if (!checkins.length) return <Empty>No 1:1s yet. The manager agent checks in after every quiz.</Empty>
  return (
    <ul className="flex flex-col divide-y rounded-lg border bg-card">
      {checkins.map((c) => {
        const thread = messages.filter((m) => m.checkin_id === c.id)
        return (
          <li key={c.id}>
            <details className="group">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted/50">
                <span className={`font-mono text-xs ${c.passed ? 'text-primary' : 'text-muted-foreground'}`}>
                  {c.passed ? 'passed' : 'not yet'} · {pct(Number(c.score))}
                </span>
                {c.rating ? <Stars value={c.rating} /> : <span className="text-xs text-muted-foreground">in progress</span>}
                <span className="line-clamp-1 min-w-0 flex-1 text-sm text-muted-foreground">{c.summary ?? `${thread.length} messages`}</span>
                <time dateTime={c.created_at} className="text-xs text-muted-foreground">
                  {relTime(c.created_at)}
                </time>
              </summary>
              <div className="flex flex-col gap-4 border-t bg-muted/30 px-4 py-4">
                <ol className="flex flex-col gap-3">
                  {thread.map((m, i) => (
                    <li key={i} className={`flex flex-col gap-1 ${m.role === 'agent' ? 'items-end' : 'items-start'}`}>
                      <span className="font-mono text-xs text-muted-foreground">{m.role === 'manager' ? 'Manager' : 'Agent'}</span>
                      <p
                        className={`max-w-prose rounded-lg px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap ${m.role === 'manager' ? 'border bg-card' : 'bg-primary text-primary-foreground'}`}
                      >
                        {m.text}
                      </p>
                    </li>
                  ))}
                </ol>
                {c.rating && (
                  <div className="grid gap-4 text-sm sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <h4 className="text-xs font-medium text-muted-foreground">Strengths</h4>
                      <ul className="flex flex-col gap-1">{(c.strengths ?? []).map((s) => <li key={s}>{s}</li>)}</ul>
                    </div>
                    <div className="flex flex-col gap-1">
                      <h4 className="text-xs font-medium text-muted-foreground">Growth areas</h4>
                      <ul className="flex flex-col gap-1">{(c.growth ?? []).map((s) => <li key={s}>{s}</li>)}</ul>
                    </div>
                  </div>
                )}
              </div>
            </details>
          </li>
        )
      })}
    </ul>
  )
}
