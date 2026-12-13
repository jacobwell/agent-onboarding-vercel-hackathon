import Link from 'next/link'
import { AuthShell } from '@/components/auth-shell'

export default function AuthErrorPage() {
  return (
    <AuthShell title="That link didn't work" subtitle="It may have expired or already been used. Sign in, or request a new link by signing up again.">
      <Link href="/auth/login" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
        Go to sign in
      </Link>
    </AuthShell>
  )
}
