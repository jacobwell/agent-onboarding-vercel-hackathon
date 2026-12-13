'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { adminDb } from '@/lib/supabase/admin'
import { requireOrgForAction } from '@/lib/auth'
import { randomToken, sha256 } from '@/lib/crypto'
import { ingestSource, type IngestResult } from '@/lib/brain'
import { clearDemoData, seedDemoData } from '@/lib/demo-seed'

type FormState<T = object> = ({ error?: string } & Partial<T>) | null

async function requireOrgAdmin() {
  const { user, orgId } = await requireOrgForAction()
  const { data } = await adminDb()
    .from('org_members')
    .select('role')
    .eq('org_id', orgId)
    .eq('user_id', user.id)
    .maybeSingle()
  if (!data || !['owner', 'admin'].includes(data.role)) throw new Error('Only org owners and admins can do this')
  return { user, orgId }
}

const orgSchema = z.object({
  name: z.string().trim().min(2).max(80),
  board_channel: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9_-]{0,79}$/),
})

export async function createOrg(_: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const parsed = orgSchema.safeParse({ name: formData.get('name'), board_channel: formData.get('board_channel') })
  if (!parsed.success) {
    return { error: 'Use a name of 2–80 characters, and a channel of lowercase letters, numbers, - or _.' }
  }

  const db = adminDb()
  const { data: existing } = await db.from('org_members').select('org_id').eq('user_id', user.id).limit(1).maybeSingle()
  if (existing) redirect('/setup')

  const { data: org, error } = await db
    .from('orgs')
    .insert({ ...parsed.data, created_by: user.id })
    .select('id')
    .single()
  if (error || !org) return { error: 'Could not create the organization. Try again.' }

  const { error: memberError } = await db.from('org_members').insert({ org_id: org.id, user_id: user.id, role: 'owner' })
  if (memberError) {
    await db.from('orgs').delete().eq('id', org.id)
    return { error: 'Could not create the organization. Try again.' }
  }
  redirect('/setup')
}

export async function createApiKey(_: FormState<{ key: string }>, formData: FormData): Promise<FormState<{ key: string }>> {
  const parsed = z.string().trim().min(1).max(60).safeParse(formData.get('name'))
  if (!parsed.success) return { error: 'Give the key a name of up to 60 characters.' }
  try {
    const { orgId } = await requireOrgAdmin()
    const key = `fd_${randomToken(24)}`
    const { error } = await adminDb()
      .from('api_keys')
      .insert({ org_id: orgId, name: parsed.data, prefix: key.slice(0, 10), key_hash: sha256(key) })
    if (error) return { error: 'Could not create the key.' }
    revalidatePath('/setup')
    return { key }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Could not create the key.' }
  }
}

export async function revokeApiKey(formData: FormData) {
  const id = z.string().uuid().parse(formData.get('id'))
  const { orgId } = await requireOrgAdmin()
  await adminDb()
    .from('api_keys')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', id)
    .eq('org_id', orgId)
    .is('revoked_at', null)
  revalidatePath('/setup')
}

const MAX_SOURCE_CHARS = 400_000

export async function ingestBrainSource(
  _: FormState<{ result: IngestResult }>,
  formData: FormData,
): Promise<FormState<{ result: IngestResult }>> {
  const file = formData.get('file')
  let content = String(formData.get('content') ?? '')
  let title = String(formData.get('title') ?? '').trim()

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_SOURCE_CHARS * 2) return { error: 'File is too large. Keep sources under about 400 KB.' }
    if (!/\.(md|mdx|markdown|txt)$/i.test(file.name)) return { error: 'Upload a Markdown or plain-text file.' }
    content = await file.text()
    title ||= file.name
  }

  if (!title || title.length > 200) return { error: 'Give the source a title (up to 200 characters).' }
  if (!content.trim()) return { error: 'Paste content or choose a file.' }
  if (content.length > MAX_SOURCE_CHARS) return { error: 'Source is too long. Split it into smaller documents.' }

  try {
    const { orgId } = await requireOrgForAction()
    const result = await ingestSource(orgId, { title, content, kind: 'upload' })
    revalidatePath('/brain')
    revalidatePath('/drift')
    revalidatePath('/agents')
    revalidatePath('/')
    return { result }
  } catch (e) {
    console.error('[firstday] ingest failed', e)
    return { error: 'Ingest failed. Check the server logs and try again.' }
  }
}

export async function loadDemoData(_: FormState): Promise<FormState> {
  try {
    const { orgId } = await requireOrgAdmin()
    await seedDemoData(orgId)
  } catch (e) {
    console.error('[firstday] demo seed failed', e)
    return { error: e instanceof Error && e.message.startsWith('Only') ? e.message : 'Could not load demo data.' }
  }
  revalidatePath('/', 'layout')
  return null
}

export async function removeDemoData(_: FormState): Promise<FormState> {
  try {
    const { orgId } = await requireOrgAdmin()
    await clearDemoData(orgId)
  } catch (e) {
    return { error: e instanceof Error && e.message.startsWith('Only') ? e.message : 'Could not clear demo data.' }
  }
  revalidatePath('/', 'layout')
  return null
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/auth/login')
}
