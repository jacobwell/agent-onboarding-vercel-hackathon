import type { Metadata } from 'next'
import { requireOrg } from '@/lib/auth'
import { loadEye, parseFilters } from '@/lib/eye'
import { PageHeader } from '@/components/dash/shell'
import { EyeBoard } from '@/components/eye/eye-board'

export const metadata: Metadata = { title: 'Eye' }

export default async function EyePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { org, role } = await requireOrg()
  const filters = parseFilters(await searchParams)
  const initial = await loadEye(org.id, filters)
  const isAdmin = ['owner', 'admin'].includes(role)

  return (
    <>
      <PageHeader
        title="Eye"
        description="Every agent at once. Live pass rates, grades, manager check-ins and PIPs, sliced by department, team, role and seniority down to a single agent."
      />
      <EyeBoard key={JSON.stringify(filters)} initial={initial} filters={filters} isAdmin={isAdmin} />
    </>
  )
}
