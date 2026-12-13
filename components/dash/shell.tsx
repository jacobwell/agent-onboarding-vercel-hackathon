import Link from 'next/link'
import { signOut } from '@/app/actions'
import { NavLinks } from './nav-links'

export function DashShell({ orgName, email, children }: { orgName: string; email: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 md:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2 font-mono text-sm font-semibold tracking-tight">
              <span aria-hidden className="size-3 rounded-sm bg-primary" />
              FirstDay
            </Link>
            <span aria-hidden className="text-border">
              /
            </span>
            <span className="truncate text-sm text-muted-foreground">{orgName}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden truncate text-xs text-muted-foreground sm:inline">{email}</span>
            <form action={signOut}>
              <button type="submit" className="text-xs font-medium text-muted-foreground hover:text-foreground">
                Sign out
              </button>
            </form>
          </div>
        </div>
        <NavLinks />
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-8 md:px-6">{children}</main>
    </div>
  )
}

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex max-w-2xl flex-col gap-1.5">
        <h1 className="text-balance text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  )
}

export function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-sm font-semibold">{title}</h2>
        {description && <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  )
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-md border border-dashed px-4 py-8 text-center text-sm leading-relaxed text-muted-foreground">{children}</p>
}
