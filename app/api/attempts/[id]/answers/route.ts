import { z } from 'zod'
import { handle, json, parseBody } from '@/lib/api'
import { requireAgent, requireApiKey } from '@/lib/auth'
import { submitAnswers } from '@/lib/attempts'

export const maxDuration = 300

const schema = z.object({
  answers: z
    .array(z.object({ item_id: z.string().min(1).max(80), answer: z.string().max(4000) }))
    .min(1)
    .max(40),
})

export const POST = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { orgId } = await requireApiKey(req)
  const agent = await requireAgent(req, orgId)
  const { id } = await ctx.params
  if (!z.uuid().safeParse(id).success) return json({ error: 'Invalid attempt id' }, 400)
  const { answers } = await parseBody(req, schema)
  return json(await submitAnswers(orgId, agent, id, answers))
})
