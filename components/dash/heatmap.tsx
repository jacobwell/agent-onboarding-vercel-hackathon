import Link from 'next/link'
import { cn } from '@/lib/utils'
import { pct, type HeatCell, type Heatmap as HeatmapData } from '@/lib/dashboard'

const STATE_LABEL: Record<HeatCell['state'], string> = {
  none: 'not certified',
  active: 'certified',
  failing: 'certified but weak',
  stale: 'stale — needs recertification',
  revoked: 'revoked',
}

function cellStyle(cell: HeatCell): React.CSSProperties | undefined {
  if (cell.state !== 'active' && cell.state !== 'failing') return undefined
  const m = Math.max(0, Math.min(1, cell.mastery ?? 0))
  return { backgroundColor: `color-mix(in oklch, var(--primary) ${Math.round(18 + m * 82)}%, var(--muted))` }
}

function shortLabel(id: string) {
  return id.includes('.') ? id.split('.').slice(1).join('.') : id
}

export function Heatmap({ data }: { data: HeatmapData }) {
  const { groups, rows } = data
  const cols = groups.flatMap((g) => g.objectives.map((o) => ({ g, o })))

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="border-separate border-spacing-0 text-sm">
          <caption className="sr-only">Per-objective mastery for each agent, grouped by archetype</caption>
          <thead>
            <tr>
              <th scope="col" rowSpan={2} className="sticky left-0 z-10 border-b bg-card px-4 py-2 text-left align-bottom font-medium">
                Agent
              </th>
              {groups.map((g) => (
                <th
                  key={g.slug}
                  scope="colgroup"
                  colSpan={g.objectives.length}
                  className="border-b border-l px-2 pt-3 pb-1 text-left text-xs font-medium whitespace-nowrap"
                >
                  {g.title}
                </th>
              ))}
            </tr>
            <tr>
              {cols.map(({ g, o }, i) => (
                <th
                  key={`${g.slug}:${o.id}`}
                  scope="col"
                  title={o.statement}
                  className={cn(
                    'h-24 border-b px-0.5 pb-2 align-bottom font-mono text-[11px] font-normal text-muted-foreground',
                    i === 0 || cols[i - 1].g.slug !== g.slug ? 'border-l' : '',
                  )}
                >
                  <span className="inline-block origin-bottom-left translate-x-3 -rotate-50 whitespace-nowrap">{shortLabel(o.id)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ agent, cells }) => (
              <tr key={agent.id}>
                <th scope="row" className="sticky left-0 z-10 border-b bg-card px-4 py-1.5 text-left font-normal whitespace-nowrap">
                  <Link href={`/agents/${agent.id}`} className="flex flex-col hover:underline">
                    <span className="font-mono text-sm">{agent.board_profile}</span>
                    <span className="text-xs text-muted-foreground">
                      {agent.harness} · {agent.model}
                    </span>
                  </Link>
                </th>
                {cols.map(({ g, o }, i) => {
                  const cell = cells[`${g.slug}:${o.id}`]
                  const label = `${agent.board_profile}, ${o.id}: ${STATE_LABEL[cell.state]}${cell.mastery !== null ? `, ${pct(cell.mastery)} mastery` : ''}`
                  return (
                    <td
                      key={`${g.slug}:${o.id}`}
                      className={cn('border-b p-0.5', i === 0 || cols[i - 1].g.slug !== g.slug ? 'border-l pl-1.5' : '')}
                    >
                      <div
                        role="img"
                        aria-label={label}
                        title={label}
                        style={cellStyle(cell)}
                        className={cn(
                          'size-7 rounded-sm',
                          cell.state === 'none' && 'border border-dashed border-border',
                          cell.state === 'failing' && 'ring-2 ring-destructive ring-inset',
                          cell.state === 'stale' && 'cell-stale',
                          cell.state === 'stale' && cell.fresh && 'cell-stale-fresh',
                          cell.state === 'revoked' && 'bg-destructive/25',
                        )}
                      />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Legend />
    </div>
  )
}

function Legend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
      <li className="flex items-center gap-2">
        <span aria-hidden className="flex">
          {[0.2, 0.5, 0.8, 1].map((m) => (
            <span
              key={m}
              className="size-3"
              style={{ backgroundColor: `color-mix(in oklch, var(--primary) ${Math.round(18 + m * 82)}%, var(--muted))` }}
            />
          ))}
        </span>
        Mastery, low to high
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className="cell-stale size-3 rounded-sm" />
        Stale (docs changed or expired)
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className="size-3 rounded-sm ring-2 ring-destructive ring-inset" />
        Weak objective
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className="size-3 rounded-sm border border-dashed border-border" />
        Not certified
      </li>
    </ul>
  )
}
