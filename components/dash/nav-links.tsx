'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

const LINKS = [
  { href: '/', label: 'Overview' },
  { href: '/eye', label: 'Eye' },
  { href: '/agents', label: 'Agents' },
  { href: '/brain', label: 'Brain' },
  { href: '/drift', label: 'Drift' },
  { href: '/lab', label: 'Lab' },
  { href: '/hr', label: 'HR' },
  { href: '/setup', label: 'Setup' },
]

export function NavLinks() {
  const pathname = usePathname()
  return (
    <nav aria-label="Dashboard" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 md:px-4">
      {LINKS.map((l) => {
        const active = l.href === '/' ? pathname === '/' : pathname.startsWith(l.href)
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'border-b-2 px-2 py-2 text-sm whitespace-nowrap transition-colors',
              active ? 'border-primary font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {l.label}
          </Link>
        )
      })}
    </nav>
  )
}
