import { NextResponse } from 'next/server'
import { requireOrgForAction } from '@/lib/auth'
import { loadEye, parseFilters } from '@/lib/eye'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  let orgId: string
  try {
    ;({ orgId } = await requireOrgForAction())
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    const data = await loadEye(orgId, parseFilters(new URL(req.url).searchParams))
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('[firstday] eye load failed', e)
    return NextResponse.json({ error: 'Could not load Eye data' }, { status: 500 })
  }
}
