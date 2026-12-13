import { z } from 'zod'
import { handle, json, parseBody } from '@/lib/api'
import { requireAgent, requireApiKey } from '@/lib/auth'
import { startAttempt } from '@/lib/attempts'

const schema = z.object({ course_id: z.uuid() })

export const POST = handle(async (req) => {
  const { orgId } = await requireApiKey(req)
  const agent = await requireAgent(req, orgId)
  const { course_id } = await parseBody(req, schema)
  const { attemptId, items } = await startAttempt(orgId, agent, course_id)
  return json({ attempt_id: attemptId, items }, 201)
})
