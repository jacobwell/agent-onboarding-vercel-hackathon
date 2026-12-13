import { handle, json } from '@/lib/api'
import { HttpError, requireApiKey } from '@/lib/auth'
import { searchBrain } from '@/lib/brain'

export const GET = handle(async (req) => {
  const { orgId } = await requireApiKey(req)
  const url = new URL(req.url)
  const q = (url.searchParams.get('q') ?? '').trim()
  if (!q || q.length > 1000) throw new HttpError(400, 'q is required (max 1000 chars)')
  const k = Math.min(Math.max(Number(url.searchParams.get('k')) || 6, 1), 20)
  return json({ results: await searchBrain(orgId, q, k) })
})
