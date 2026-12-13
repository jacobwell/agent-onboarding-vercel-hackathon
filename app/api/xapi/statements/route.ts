import { handle, json } from '@/lib/api'
import { HttpError, requireApiKey } from '@/lib/auth'
import { adminDb } from '@/lib/supabase/admin'

/** LRS read subset: filter by agent fingerprint, verb IRI, activity IRI, and since. */
export const GET = handle(async (req) => {
  const { orgId } = await requireApiKey(req)
  const p = new URL(req.url).searchParams
  const limit = Math.min(Math.max(Number(p.get('limit')) || 100, 1), 500)

  let query = adminDb()
    .from('xapi_statements')
    .select('statement, agents!inner(fingerprint)')
    .eq('org_id', orgId)
    .order('stored_at', { ascending: false })
    .limit(limit)

  const agent = p.get('agent')
  if (agent) {
    let fingerprint = agent
    try {
      fingerprint = (JSON.parse(agent) as { account?: { name?: string } }).account?.name ?? agent
    } catch {}
    if (!/^[a-f0-9]{64}$/.test(fingerprint)) throw new HttpError(400, 'agent must be a fingerprint or xAPI Agent JSON')
    query = query.eq('agents.fingerprint', fingerprint)
  }
  if (p.get('verb')) query = query.eq('verb', p.get('verb')!)
  if (p.get('activity')) query = query.eq('object_id', p.get('activity')!)
  if (p.get('since')) {
    const since = new Date(p.get('since')!)
    if (Number.isNaN(since.getTime())) throw new HttpError(400, 'since must be an ISO timestamp')
    query = query.gt('stored_at', since.toISOString())
  }

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return json({ statements: (data ?? []).map((r) => r.statement), more: '' }, 200)
})
