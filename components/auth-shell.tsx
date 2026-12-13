import Link from 'next/link'

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-6 py-12">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <Link href="/" className="flex items-center gap-2 font-mono text-sm font-semibold tracking-tight">
          <span aria-hidden className="size-3 rounded-sm bg-primary" />
          FirstDay
        </Link>
        <div className="flex flex-col gap-2">
          <h1 className="text-balance text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{subtitle}</p>}
        </div>
        {children}
      </div>
    </main>
  )
}
