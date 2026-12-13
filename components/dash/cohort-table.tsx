import { pct } from '@/lib/dashboard'

export type CohortStats = {
  cohort: 'cold' | 'certified'
  runs: number
  firstPass: number | null
  questions: number | null
  rejects: number | null
  tokens: number | null
}

const num = (n: number | null, digits = 1) => (n === null ? '—' : n.toLocaleString('en', { maximumFractionDigits: digits }))

export function CohortTable({ cohorts }: { cohorts: CohortStats[] }) {
  const [cold, cert] = cohorts
  const rows: { label: string; better: 'higher' | 'lower'; get: (c: CohortStats) => number | null; fmt: (n: number | null) => string }[] = [
    { label: 'First-pass acceptance', better: 'higher', get: (c) => c.firstPass, fmt: (n) => pct(n) },
    { label: 'Questions to lead', better: 'lower', get: (c) => c.questions, fmt: (n) => num(n) },
    { label: 'Reviewer rejects', better: 'lower', get: (c) => c.rejects, fmt: (n) => num(n) },
    { label: 'Tokens per task', better: 'lower', get: (c) => c.tokens, fmt: (n) => num(n, 0) },
  ]

  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th scope="col" className="px-4 py-2 font-medium">
              Metric
            </th>
            <th scope="col" className="px-4 py-2 text-right font-medium">
              Cold <span className="font-mono">({cold.runs})</span>
            </th>
            <th scope="col" className="px-4 py-2 text-right font-medium">
              Certified <span className="font-mono">({cert.runs})</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const a = r.get(cold)
            const b = r.get(cert)
            const wins = a !== null && b !== null && (r.better === 'higher' ? b > a : b < a)
            return (
              <tr key={r.label} className="border-b last:border-0">
                <th scope="row" className="px-4 py-2.5 text-left font-normal">
                  {r.label}
                </th>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums text-muted-foreground">{r.fmt(a)}</td>
                <td className={`px-4 py-2.5 text-right font-mono tabular-nums ${wins ? 'font-semibold text-primary' : ''}`}>{r.fmt(b)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {cold.runs + cert.runs === 0 && (
        <p className="border-t px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          No completed Board tasks yet. Results appear here as workers complete tasks on your channel.
        </p>
      )}
    </div>
  )
}
