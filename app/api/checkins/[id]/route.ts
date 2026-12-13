import { z } from 'zod'
import { handle, json } from '@/lib/api'
import { requireAgent, requireApiKey } from '@/lib/auth'
import { getCheckin } from '@/lib/manager'

export const GET = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { orgId } = await requireApiKey(req)
  const agent = await requireAgent(req, orgId)
  const { id } = await ctx.params
  if (!z.uuid().safeParse(id).success) return json({ error: 'Invalid check-in id' }, 400)
  return json(await getCheckin(orgId, agent.id, id))
})
