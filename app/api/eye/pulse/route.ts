import { NextResponse } from 'next/server'
import { requireOrgForAction } from '@/lib/auth'
import { adminDb } from '@/lib/supabase/admin'
import { pulseSwarm } from '@/lib/swarm'

export async function POST() {
  let orgId: string
  let userId: string
  try {
    const ctx = await requireOrgForAction()
    orgId = ctx.orgId
    userId = ctx.user.id
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { data } = await adminDb().from('org_members').select('role').eq('org_id', orgId).eq('user_id', userId).maybeSingle()
  if (!data || !['owner', 'admin'].includes(data.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    return NextResponse.json(await pulseSwarm(orgId, 2 + Math.floor(Math.random() * 3)))
  } catch (e) {
    console.error('[firstday] pulse failed', e)
    return NextResponse.json({ error: 'Pulse failed' }, { status: 500 })
  }
}
