import { z } from 'zod'
import { handle, json, parseBody } from '@/lib/api'
import { requireAgent, requireApiKey } from '@/lib/auth'
import { generateOrReuseCourse } from '@/lib/courses'
import { readTaskBrief } from '@/lib/board'

export const maxDuration = 300

const schema = z.object({
  archetype: z.string().regex(/^[a-z0-9-]{1,60}$/),
  role: z.string().trim().max(40).optional(),
  task_ref: z.string().trim().min(1).max(200).nullish(),
  task_brief: z.string().max(8000).nullish(),
})

export const POST = handle(async (req) => {
  const { orgId } = await requireApiKey(req)
  await requireAgent(req, orgId)
  const body = await parseBody(req, schema)
  const taskRef = body.task_ref ?? null
  const taskBrief = body.task_brief ?? (taskRef ? await readTaskBrief(taskRef) : null)
  const result = await generateOrReuseCourse(orgId, { archetype: body.archetype, role: body.role ?? 'worker', taskRef, taskBrief })
  return json({ course_id: result.courseId, reused: result.reused })
})
