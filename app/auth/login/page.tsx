import Link from 'next/link'
import { cookies } from 'next/headers'
import { AuthShell } from '@/components/auth-shell'
import { QuickEntry } from '@/components/auth/quick-entry'
import { EmailLoginForm } from '@/components/auth/email-login-form'
import { GUEST_COOKIE, normalizeGuestCode } from '@/lib/guest'

export default async function LoginPage() {
  const rememberedCode = normalizeGuestCode((await cookies()).get(GUEST_COOKIE)?.value)

  return (
    <AuthShell title="Sign in" subtitle="Watch your swarm learn, certify, and retrain.">
      <QuickEntry rememberedCode={rememberedCode} />
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span aria-hidden className="h-px flex-1 bg-border" />
        or use your account
        <span aria-hidden className="h-px flex-1 bg-border" />
      </div>
      <EmailLoginForm />
      <p className="text-sm text-muted-foreground">
        {'New here? '}
        <Link href="/auth/sign-up" className="font-medium text-primary underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  )
}
