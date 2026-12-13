import { handle, json } from '@/lib/api'
import { HttpError } from '@/lib/auth'
import { safeEqual } from '@/lib/crypto'
import { adminDb } from '@/lib/supabase/admin'
import { createRecertTask } from '@/lib/board'

const PERFORMANCE_THRESHOLD = 3

export const maxDuration = 120

export const GET = handle(async (req) => {
  const secret = process.env.CRON_SECRET
  const auth = req.headers.get('authorization') ?? ''
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) throw new HttpError(401, 'Unauthorized')

  const db = adminDb()
  const now = new Date().toISOString()
  let queued = 0

  // Expiry: certs past expires_at that have no job yet.
  const { data: expired } = await db
    .from('certifications')
    .select('id, org_id, agents(board_profile), archetypes(slug), orgs(board_channel), recert_jobs(id)')
    .is('revoked_at', null)
    .lt('expires_at', now)
    .limit(200)
  for (const c of expired ?? []) {
    if ((c.recert_jobs as unknown[]).length) continue
    await queue(c, 'expiry')
  }

  // Performance: N or more signals on one objective in the last 30 days.
  const since = new Date(Date.now() - 30 * 86400_000).toISOString()
  const { data: signals } = await db.from('performance_signals').select('org_id, agent_id, objective_id').gt('created_at', since).not('objective_id', 'is', null).limit(5000)
  const counts = new Map<string, number>()
  for (const s of signals ?? []) {
    const key = `${s.agent_id}|${s.objective_id}`
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  for (const [key, n] of counts) {
    if (n < PERFORMANCE_THRESHOLD) continue
    const [agentId, objectiveId] = key.split('|')
    const { data: certs } = await db
      .from('certifications')
      .select('id, org_id, per_objective, agents(board_profile), archetypes(slug), orgs(board_channel), recert_jobs(id, reason)')
      .eq('agent_id', agentId)
      .is('revoked_at', null)
      .gt('expires_at', now)
    for (const c of certs ?? []) {
      if (!(objectiveId in ((c.per_objective as Record<string, number>) ?? {}))) continue
      if ((c.recert_jobs as { reason: string }[]).some((j) => j.reason === 'performance')) continue
      await db.from('certifications').update({ revoked_at: now, revoked_reason: 'performance' }).eq('id', c.id)
      await queue(c, 'performance')
    }
  }

  return json({ ok: true, queued })

  async function queue(c: { id: string; org_id: string; agents: unknown; archetypes: unknown; orgs: unknown }, reason: 'expiry' | 'performance') {
    const profile = (c.agents as { board_profile: string } | null)?.board_profile ?? 'unknown'
    const slug = (c.archetypes as { slug: string } | null)?.slug ?? 'unknown'
    const channel = (c.orgs as { board_channel: string } | null)?.board_channel ?? 'work'
    const taskId = await createRecertTask(channel, { profile, archetype: slug, reason })
    await db.from('recert_jobs').insert({ org_id: c.org_id, certification_id: c.id, reason, board_task_id: taskId, status: taskId ? 'posted' : 'queued' })
    queued++
  }
})
