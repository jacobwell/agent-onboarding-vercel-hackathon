import { requireOrg } from '@/lib/auth'
import { DashShell } from '@/components/dash/shell'
import { displayIdentity } from '@/lib/guest'

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const { org, user } = await requireOrg()
  return (
    <DashShell orgName={org.name} email={displayIdentity(user)}>
      {children}
    </DashShell>
  )
}
