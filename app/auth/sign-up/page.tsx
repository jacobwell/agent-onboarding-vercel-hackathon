'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { track } from '@vercel/analytics'
import { createClient } from '@/lib/supabase/client'
import { AuthShell } from '@/components/auth-shell'
import { Field, FormError, Input } from '@/components/field'
import { Button } from '@/components/ui/button'

export default function SignUpPage() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const password = String(form.get('password'))
    if (password !== String(form.get('confirm'))) {
      setError('Passwords do not match.')
      return
    }
    setPending(true)
    setError(null)
    const { error } = await createClient().auth.signUp({
      email: String(form.get('email')),
      password,
      options: {
        emailRedirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback`,
      },
    })
    setPending(false)
    if (!error) {
      track('Sign Up', { method: 'email' })
      router.push('/auth/sign-up-success')
      return
    }
    if (error.code === 'weak_password') setError(error.message)
    else if (error.code === 'email_address_invalid') setError('That email address was rejected. Use a real mailbox.')
    else if (error.status === 429) setError('Too many sign-up attempts. Wait a bit and try again.')
    else setError('Could not create the account. Try again.')
  }

  return (
    <AuthShell title="Create an account" subtitle="You will set up your organization and Board channel next.">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 8 characters.">
          <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        </Field>
        <Field label="Confirm password" htmlFor="confirm">
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
        </Field>
        <FormError message={error} />
        <Button type="submit" disabled={pending}>
          {pending ? 'Creating…' : 'Create account'}
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        {'Already have an account? '}
        <Link href="/auth/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  )
}
