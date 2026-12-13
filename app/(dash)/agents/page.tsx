import Link from 'next/link'
import type { Metadata } from 'next'
import { requireOrg } from '@/lib/auth'
import { loadHeatmap } from '@/lib/dashboard'
import { Heatmap } from '@/components/dash/heatmap'
import { Empty, PageHeader } from '@/components/dash/shell'

export const metadata: Metadata = { title: 'Agents' }

export default async function AgentsPage() {
  const { supabase } = await requireOrg()
  const data = await loadHeatmap(supabase)

  return (
    <>
      <PageHeader
        title="Competency"
        description="Each row is a worker identity (Board profile × harness × model). Each cell is its mastery of one objective, from its latest certification. Amber cells were invalidated when the docs they were learned from changed."
      />
      {data.rows.length ? (
        <Heatmap data={data} />
      ) : (
        <Empty>
          No agents yet. Workers appear here after they call the register endpoint. See{' '}
          <Link href="/setup" className="font-medium text-primary underline-offset-4 hover:underline">
            Setup
          </Link>
          .
        </Empty>
      )}
    </>
  )
}
