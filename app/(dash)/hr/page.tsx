import type { Metadata } from 'next'
import { requireOrg } from '@/lib/auth'
import { PageHeader } from '@/components/dash/shell'
import { HrChat } from '@/components/hr/hr-chat'

export const metadata: Metadata = { title: 'HR' }

export default async function HrPage() {
  const { supabase } = await requireOrg()
  const now = new Date().toISOString()

  const [openCases, activeAssignments, overdue, activePips] = await Promise.all([
    supabase.from('hr_cases').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    supabase.from('course_assignments').select('id', { count: 'exact', head: true }).eq('status', 'assigned'),
    supabase.from('course_assignments').select('id', { count: 'exact', head: true }).eq('status', 'assigned').lt('due_at', now),
    supabase.from('pips').select('id', { count: 'exact', head: true }).eq('status', 'active'),
  ])

  const stats = [
    { label: 'Open HR cases', value: openCases.count ?? 0 },
    { label: 'Assigned courses', value: activeAssignments.count ?? 0 },
    { label: 'Overdue', value: overdue.count ?? 0 },
    { label: 'Active PIPs', value: activePips.count ?? 0 },
  ]

  return (
    <>
      <PageHeader
        title="HR"
        description="An eve agent that runs your workforce: it writes and edits courses, assigns them, reviews 1:1 chats, runs coaching chats, and opens or closes PIPs. Anything that changes an agent's standing or a course waits for your approval."
      />
      <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col gap-1 bg-card p-4">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className="font-mono text-2xl font-semibold tabular-nums">{s.value}</dd>
          </div>
        ))}
      </dl>
      <HrChat />
    </>
  )
}
