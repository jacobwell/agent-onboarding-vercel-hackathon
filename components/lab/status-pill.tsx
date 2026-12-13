import { cn } from '@/lib/utils'

export function StatusPill({ status, round, rounds }: { status: string; round: number; rounds: number }) {
  const label = status === 'running' ? `Round ${Math.max(round, 1)}/${rounds}` : status
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 font-mono text-xs capitalize',
        status === 'completed' && 'bg-primary/15 text-primary',
        status === 'running' && 'bg-secondary text-secondary-foreground',
        status === 'queued' && 'bg-muted text-muted-foreground',
        status === 'failed' && 'bg-destructive/15 text-destructive',
        status === 'cancelled' && 'bg-muted text-muted-foreground line-through',
      )}
    >
      {status === 'running' && <span className="size-1.5 animate-pulse rounded-full bg-primary" aria-hidden />}
      {label}
    </span>
  )
}
