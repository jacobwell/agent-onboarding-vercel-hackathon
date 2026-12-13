'use server'

import { revalidatePath } from 'next/cache'
import { adminDb } from '@/lib/supabase/admin'
import { requireOrgForAction } from '@/lib/auth'
import { seedSwarm } from '@/lib/swarm'
import { authorRoleCourses, writeEyeInsights } from '@/lib/ai-author'
import { loadEye, LEVELS, type EyeFilters } from '@/lib/eye'

export type EyeActionResult = { ok: true; message: string } | { ok: false; message: string }

async function requireAdmin() {
  const { user, orgId } = await requireOrgForAction()
  const { data } = await adminDb().from('org_members').select('role').eq('org_id', orgId).eq('user_id', user.id).maybeSingle()
  if (!data || !['owner', 'admin'].includes(data.role)) throw new Error('Only org owners and admins can do this')
  return orgId
}

const fail = (e: unknown, fallback: string): EyeActionResult => {
  console.error('[firstday] eye action failed', e)
  return { ok: false, message: e instanceof Error && e.message.startsWith('Only') ? e.message : fallback }
}

export async function hireSwarm(): Promise<EyeActionResult> {
  try {
    const orgId = await requireAdmin()
    const r = await seedSwarm(orgId)
    revalidatePath('/', 'layout')
    return r.agents
      ? { ok: true, message: `Hired ${r.agents} agents across 12 teams with ${r.attempts} graded attempts.` }
      : { ok: true, message: 'The swarm is already hired.' }
  } catch (e) {
    return fail(e, 'Could not hire the swarm.')
  }
}

export async function aiAuthorCourses(): Promise<EyeActionResult> {
  try {
    const orgId = await requireAdmin()
    const r = await authorRoleCourses(orgId)
    revalidatePath('/courses')
    return r.authored
      ? { ok: true, message: `${r.authored} AI authors wrote role courses in parallel${r.failed ? ` (${r.failed} failed)` : ''}.` }
      : { ok: false, message: 'No courses were authored. Check the server logs.' }
  } catch (e) {
    return fail(e, 'Course authoring failed.')
  }
}

export async function aiWriteInsights(filters: EyeFilters): Promise<EyeActionResult> {
  try {
    const orgId = await requireAdmin()
    const clean: EyeFilters = {}
    for (const l of LEVELS) if (typeof filters[l] === 'string' && filters[l]!.length <= 80) clean[l] = filters[l]
    const data = await loadEye(orgId, clean)
    if (!data.kpis.agents) return { ok: false, message: 'No agents in this slice yet.' }
    const n = await writeEyeInsights(orgId, data)
    return { ok: true, message: `Analyst agent wrote ${n} insights.` }
  } catch (e) {
    return fail(e, 'Insight generation failed.')
  }
}
