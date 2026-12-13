import { z } from 'zod'
import { handle, json, parseBody } from '@/lib/api'
import { HttpError, requireAgent, requireApiKey } from '@/lib/auth'
import { checkGate } from '@/lib/gate'

const schema = z.object({
  required: z.array(z.string().regex(/^[a-z0-9-]{1,60}$/)).min(1).max(10),
  task_ref: z.string().trim().min(1).max(200).nullish(),
})

export const POST = handle(async (req) => {
  const { orgId } = await requireApiKey(req)
  const agent = await requireAgent(req, orgId)
  const body = await parseBody(req, schema)
  const result = await checkGate(orgId, agent, body.required, body.task_ref ?? null)
  if ('error' in result && result.error) throw new HttpError(400, result.error)
  return json(result)
})
