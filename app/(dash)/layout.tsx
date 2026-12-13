import { requireOrg } from '@/lib/auth'
import { DashShell } from '@/components/dash/shell'

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const { org, user } = await requireOrg()
  return (
    <DashShell orgName={org.name} email={user.email ?? ''}>
      {children}
    </DashShell>
  )
}
