import Link from 'next/link'
import { cn } from '@/lib/utils'
import type { EyeData } from '@/lib/eye'

const letter = (s: number) => (s >= 0.9 ? 'A' : s >= 0.8 ? 'B' : s >= 0.7 ? 'C' : s >= 0.6 ? 'D' : 'F')

function tone(score: number, attempts: number) {
  if (!attempts) return 'bg-muted text-muted-foreground'
  if (score >= 0.85) return 'bg-primary text-primary-foreground'
  if (score >= 0.75) return 'bg-primary/60 text-primary-foreground'
  if (score >= 0.68) return 'bg-primary/20 text-foreground'
  if (score >= 0.6) return 'bg-destructive/25 text-foreground'
  return 'bg-destructive text-primary-foreground'
}

export function RoleSeniorityHeatmap({ heatmap, hrefFor }: { heatmap: EyeData['heatmap']; hrefFor: (role: string, seniority: string) => string }) {
  if (heatmap.roles.length === 0) return null
  const cell = (r: string, s: string) => heatmap.cells.find((c) => c.role === r && c.seniority === s)

  return (
    <section className="flex flex-col gap-3 rounded-lg border bg-card p-4" aria-labelledby="heat-h">
      <div className="flex flex-col gap-1 md:flex-row md:items-baseline md:justify-between">
        <h2 id="heat-h" className="text-sm font-semibold">
          Role × seniority
          <span className="ml-2 font-normal text-muted-foreground">Average score per cell. Click to open that slice.</span>
        </h2>
        <div className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground" aria-hidden>
          <span>F</span>
          {['bg-destructive', 'bg-destructive/25', 'bg-primary/20', 'bg-primary/60', 'bg-primary'].map((c) => (
            <span key={c} className={cn('size-3 rounded-sm', c)} />
          ))}
          <span>A</span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1 text-xs">
          <thead>
            <tr>
              <th scope="col" className="sr-only">
                Role
              </th>
              {heatmap.seniorities.map((s) => (
                <th key={s} scope="col" className="px-1 pb-1 text-center font-mono font-normal capitalize text-muted-foreground">
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {heatmap.roles.map((r) => (
              <tr key={r}>
                <th scope="row" className="whitespace-nowrap pr-2 text-left font-medium capitalize">
                  {r}
                </th>
                {heatmap.seniorities.map((s) => {
                  const c = cell(r, s)
                  if (!c) return <td key={s} className="h-11 min-w-16 rounded-md border border-dashed" aria-label={`${r} ${s}: no agents`} />
                  return (
                    <td key={s} className="h-11 min-w-16 p-0">
                      <Link
                        href={hrefFor(r, s)}
                        className={cn(
                          'flex h-full flex-col items-center justify-center rounded-md font-mono tabular-nums outline-offset-2 transition-transform hover:scale-[1.04]',
                          tone(c.avgScore, c.attempts),
                        )}
                        aria-label={`${r}, ${s}: ${c.agents} agents, ${c.attempts ? `average ${Math.round(c.avgScore * 100)}%` : 'no attempts'}`}
                      >
                        <span className="text-sm font-semibold">{c.attempts ? letter(c.avgScore) : '–'}</span>
                        <span className="text-[10px] opacity-80">
                          {c.attempts ? `${Math.round(c.avgScore * 100)}%` : ''} · {c.agents}
                        </span>
                      </Link>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
