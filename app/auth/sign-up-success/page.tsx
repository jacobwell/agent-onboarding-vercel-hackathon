import Link from 'next/link'
import { AuthShell } from '@/components/auth-shell'

export default function SignUpSuccessPage() {
  return (
    <AuthShell
      title="Check your email"
      subtitle="We sent a confirmation link. Open it on this device to finish signing up, then create your organization."
    >
      <Link href="/auth/login" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
        Back to sign in
      </Link>
    </AuthShell>
  )
}
