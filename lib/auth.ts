import 'server-only'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { adminDb } from '@/lib/supabase/admin'
import { sha256 } from '@/lib/crypto'

export type Org = { id: string; name: string; board_channel: string }

/** Dashboard pages: a signed-in user who belongs to an org. */
export async function requireOrg() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: membership } = await supabase
    .from('org_members')
    .select('org_id, role, orgs(id, name, board_channel)')
    .eq('user_id', user.id)
    .order('created_at')
    .limit(1)
    .maybeSingle()

  if (!membership?.orgs) redirect('/setup')
  return { supabase, user, org: membership.orgs as unknown as Org, role: membership.role as string }
}

/** Server actions: same check, but throws instead of redirecting for a missing org. */
export async function requireOrgForAction() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const { data: membership } = await supabase
    .from('org_members')
    .select('org_id')
    .eq('user_id', user.id)
    .order('created_at')
    .limit(1)
    .maybeSingle()
  if (!membership) throw new Error('No organization')
  return { user, orgId: membership.org_id as string }
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

/** Agent-facing API: `Authorization: Bearer fd_...` org key. */
export async function requireApiKey(req: Request) {
  const header = req.headers.get('authorization') ?? ''
  const key = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!key.startsWith('fd_') || key.length > 200) throw new HttpError(401, 'Missing or invalid API key')

  const db = adminDb()
  const { data } = await db
    .from('api_keys')
    .select('id, org_id, revoked_at')
    .eq('key_hash', sha256(key))
    .maybeSingle()
  if (!data || data.revoked_at) throw new HttpError(401, 'Missing or invalid API key')

  void db.from('api_keys').update({ last_used_at: new Date().toISOString() }).eq('id', data.id).then()
  return { orgId: data.org_id as string }
}

/** Resolve the calling agent from `X-FirstDay-Agent` and bind it to the key's org. */
export async function requireAgent(req: Request, orgId: string) {
  const fingerprint = req.headers.get('x-firstday-agent') ?? ''
  if (!/^[a-f0-9]{64}$/.test(fingerprint)) throw new HttpError(401, 'Missing X-FirstDay-Agent fingerprint')
  const { data } = await adminDb()
    .from('agents')
    .select('id, org_id, board_profile, harness, model, fingerprint')
    .eq('org_id', orgId)
    .eq('fingerprint', fingerprint)
    .maybeSingle()
  if (!data) throw new HttpError(403, 'Unknown agent for this org; call /api/agents/register first')
  return data as { id: string; org_id: string; board_profile: string; harness: string; model: string; fingerprint: string }
}
