import { cn } from '@/lib/utils'

export function WindowFrame({
  title,
  dark,
  className,
  children,
}: {
  title: string
  dark?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border shadow-[0_24px_48px_-28px] shadow-foreground/25',
        dark ? 'border-foreground bg-foreground' : 'bg-card',
        className,
      )}
    >
      <div className={cn('flex items-center gap-3 border-b px-4 py-2.5', dark ? 'border-background/10' : 'bg-muted/50')}>
        <span aria-hidden className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className={cn('size-2.5 rounded-full', dark ? 'bg-background/20' : 'bg-border')} />
          ))}
        </span>
        <span className={cn('truncate font-mono text-[11px]', dark ? 'text-background/60' : 'text-muted-foreground')}>{title}</span>
      </div>
      {children}
    </div>
  )
}
