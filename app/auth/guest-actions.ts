'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { track } from '@vercel/analytics/server'
import { createClient } from '@/lib/supabase/server'
import { adminDb } from '@/lib/supabase/admin'
import { seedDemoData } from '@/lib/demo-seed'
import {
  GUEST_COOKIE,
  generateGuestCode,
  guestBoardChannel,
  guestCredentials,
  normalizeGuestCode,
} from '@/lib/guest'

type EnterState = { error?: string } | null

async function ensureGuestOrg(userId: string, code: string) {
  const db = adminDb()
  const { data: member } = await db.from('org_members').select('org_id').eq('user_id', userId).limit(1).maybeSingle()
  if (member) return

  const { data: org, error } = await db
    .from('orgs')
    .insert({ name: `Workspace ${code}`, board_channel: guestBoardChannel(code), created_by: userId })
    .select('id')
    .single()
  if (error || !org) throw new Error('Could not create the workspace')

  const { error: memberError } = await db.from('org_members').insert({ org_id: org.id, user_id: userId, role: 'owner' })
  if (memberError) {
    await db.from('orgs').delete().eq('id', org.id)
    throw new Error('Could not create the workspace')
  }
  await seedDemoData(org.id)
}

export async function enterWorkspace(_: EnterState, formData: FormData): Promise<EnterState> {
  const raw = String(formData.get('code') ?? '').trim()
  const generated = formData.get('mode') === 'go' || !raw
  const code = generated ? generateGuestCode() : normalizeGuestCode(raw)
  if (!code) return { error: 'Use 4 to 32 letters, numbers or dashes.' }

  let isNewUser = false
  try {
    const creds = guestCredentials(code)
    const supabase = await createClient()

    let { data, error } = await supabase.auth.signInWithPassword(creds)
    if (error?.code === 'invalid_credentials') {
      const { error: createError } = await adminDb().auth.admin.createUser({
        ...creds,
        email_confirm: true,
        user_metadata: { guest_code: code },
      })
      if (createError && createError.code !== 'email_exists') throw createError
      isNewUser = !createError
      ;({ data, error } = await supabase.auth.signInWithPassword(creds))
    }
    if (error?.status === 429) return { error: 'Too many attempts. Wait a minute and try again.' }
    if (error || !data.user) throw error ?? new Error('Sign-in failed')

    await ensureGuestOrg(data.user.id, code)
  } catch (e) {
    console.error('[firstday] guest entry failed', e)
    return { error: 'Could not open that workspace. Try again.' }
  }

  if (isNewUser) {
    // Analytics must never block entry, so failures are only logged.
    await track('Sign Up', { method: generated ? 'one_click' : 'guest_id' }).catch((e) =>
      console.error('[firstday] sign-up tracking failed', e),
    )
  }

  ;(await cookies()).set(GUEST_COOKIE, code, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 365,
    path: '/',
  })
  redirect('/')
}

export async function forgetWorkspace() {
  ;(await cookies()).delete(GUEST_COOKIE)
  redirect('/auth/login')
}
