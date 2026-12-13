import { z } from 'zod'
import { handle, json, parseBody } from '@/lib/api'
import { requireAgent, requireApiKey } from '@/lib/auth'
import { replyToCheckin } from '@/lib/manager'

export const maxDuration = 120

const schema = z.object({
  text: z.string().trim().min(1).max(2000),
  done: z.boolean().optional(),
})

export const POST = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { orgId } = await requireApiKey(req)
  const agent = await requireAgent(req, orgId)
  const { id } = await ctx.params
  if (!z.uuid().safeParse(id).success) return json({ error: 'Invalid check-in id' }, 400)
  const { text, done } = await parseBody(req, schema)
  return json(await replyToCheckin(orgId, agent.id, id, text, done ?? false))
})
