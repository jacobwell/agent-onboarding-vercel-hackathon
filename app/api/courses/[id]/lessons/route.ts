import { handle, json } from '@/lib/api'
import { HttpError, requireAgent, requireApiKey } from '@/lib/auth'
import { adminDb } from '@/lib/supabase/admin'
import { activity, emit } from '@/lib/xapi'
import type { Lesson } from '@/lib/courses'

export const GET = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { orgId } = await requireApiKey(req)
  const agent = await requireAgent(req, orgId)
  const { id } = await ctx.params

  const { data: course } = await adminDb()
    .from('courses')
    .select('id, summary, lessons, task_ref, archetypes(slug, version, title)')
    .eq('id', id)
    .eq('org_id', orgId)
    .maybeSingle()
  if (!course) throw new HttpError(404, 'Course not found')

  const lessons = (course.lessons ?? []) as Lesson[]
  const objectId = activity.course(orgId, course.id)
  await emit({ orgId, agent, verb: 'launched', objectId })
  for (const l of lessons) {
    await emit({ orgId, agent, verb: 'experienced', objectId: `${objectId}/lesson/${l.objective_id}`, objectName: l.title })
  }

  return json({ course_id: course.id, archetype: course.archetypes, summary: course.summary, lessons })
})
