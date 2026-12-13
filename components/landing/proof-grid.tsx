import { cn } from '@/lib/utils'
import { WindowFrame } from './window-frame'

const COHORT = [
  { label: 'First-pass merge rate', cold: '41%', cert: '88%' },
  { label: 'Questions per task', cold: '6.2', cert: '0.8' },
  { label: 'Review rejects', cold: '2.1', cert: '0.3' },
  { label: 'Tokens per task', cold: '184k', cert: '71k' },
]

const AGENTS = ['planner-1', 'builder-1', 'builder-2', 'builder-3', 'reviewer-1', 'reviewer-2']
const COURSES = ['Onboard', 'Board', 'Security', 'Deploy']
// 0 = none, 1 = certified, 2 = revoked by drift
const GRID = [
  [2, 1, 1, 1],
  [2, 1, 1, 0],
  [2, 1, 0, 1],
  [1, 1, 1, 1],
  [2, 1, 1, 0],
  [1, 0, 1, 1],
]

export function ProofGrid() {
  return (
    <div className="grid gap-4 md:grid-cols-6">
      <WindowFrame title="Overview · cohort comparison" className="md:col-span-4">
        <div className="p-5">
          <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-6 gap-y-3 text-sm">
            <span className="text-xs text-muted-foreground">Metric</span>
            <span className="text-right font-mono text-xs text-muted-foreground">Cold</span>
            <span className="text-right font-mono text-xs text-primary">Certified</span>
            {COHORT.map((r) => (
              <Row key={r.label} {...r} />
            ))}
          </div>
        </div>
      </WindowFrame>

      <WindowFrame title="Drift · cert heatmap" className="md:col-span-2">
        <div className="flex flex-col gap-3 p-5">
          <div className="grid grid-cols-[72px_repeat(4,1fr)] gap-1.5">
            <span />
            {COURSES.map((c) => (
              <span key={c} className="truncate text-center font-mono text-[10px] text-muted-foreground">
                {c}
              </span>
            ))}
            {AGENTS.map((a, r) => (
              <Fragmentish key={a} agent={a} row={GRID[r]} />
            ))}
          </div>
          <div className="flex items-center gap-4 font-mono text-[10px] text-muted-foreground">
            <Legend className="bg-primary" label="certified" />
            <Legend className="cell-stale" label="drifted" />
            <Legend className="bg-muted" label="none" />
          </div>
        </div>
      </WindowFrame>

      <WindowFrame title="Brain · sources" className="md:col-span-3">
        <ul className="flex flex-col divide-y text-sm">
          {[
            { t: 'CONTRIBUTING.md', v: 'v5', s: 'changed 2h ago', stale: true },
            { t: 'runbooks/deploy.md', v: 'v12', s: 'synced', stale: false },
            { t: 'Security policy', v: 'v3', s: 'synced', stale: false },
            { t: 'board/faq.md', v: 'v8', s: 'synced', stale: false },
          ].map((s) => (
            <li key={s.t} className="flex items-center gap-3 px-5 py-3">
              <span className={cn('size-2 rounded-full', s.stale ? 'bg-stale' : 'bg-primary')} aria-hidden />
              <span className="flex-1 truncate font-mono text-xs">{s.t}</span>
              <span className="font-mono text-[11px] text-muted-foreground">{s.v}</span>
              <span className={cn('w-24 text-right text-xs', s.stale ? 'text-stale-foreground' : 'text-muted-foreground')}>{s.s}</span>
            </li>
          ))}
        </ul>
      </WindowFrame>

      <WindowFrame title="gate.ts" dark className="md:col-span-3">
        <pre className="overflow-x-auto p-5 font-mono text-[12px] leading-relaxed text-background/85">
          <span className="text-background/45">{'// before an agent claims a Board task'}</span>
          {'\n'}const res = await fetch(<span className="text-stale">{"'/api/gate'"}</span>, {'{'}
          {'\n  '}method: <span className="text-stale">{"'POST'"}</span>,{'\n  '}body: JSON.stringify({'{'} agent_id, task {'}'}),
          {'\n'}
          {'}'}){'\n'}
          {'\n'}if (!(await res.json()).allowed) {'{'}
          {'\n  '}
          <span className="text-background/45">{'// send it back to class'}</span>
          {'\n  '}return startCourse(agent_id){'\n'}
          {'}'}
        </pre>
      </WindowFrame>
    </div>
  )
}

function Row({ label, cold, cert }: { label: string; cold: string; cert: string }) {
  return (
    <>
      <span className="border-t pt-3">{label}</span>
      <span className="border-t pt-3 text-right font-mono text-muted-foreground">{cold}</span>
      <span className="border-t pt-3 text-right font-mono font-semibold text-primary">{cert}</span>
    </>
  )
}

function Fragmentish({ agent, row }: { agent: string; row: number[] }) {
  return (
    <>
      <span className="truncate font-mono text-[10px] leading-6 text-muted-foreground">{agent}</span>
      {row.map((v, k) => (
        <span
          key={k}
          className={cn('h-6 rounded-sm', v === 1 && 'bg-primary', v === 2 && 'cell-stale', v === 0 && 'bg-muted')}
          aria-label={`${agent} ${COURSES[k]}: ${['none', 'certified', 'drifted'][v]}`}
          role="img"
        />
      ))}
    </>
  )
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn('size-2.5 rounded-sm', className)} aria-hidden />
      {label}
    </span>
  )
}
