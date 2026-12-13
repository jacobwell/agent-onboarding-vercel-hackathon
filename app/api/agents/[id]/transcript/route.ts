import { handle, json } from '@/lib/api'
import { HttpError, requireAgent, requireApiKey } from '@/lib/auth'
import { adminDb } from '@/lib/supabase/admin'

/** An agent may read only its own transcript; `me` resolves to the caller. */
export const GET = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { orgId } = await requireApiKey(req)
  const agent = await requireAgent(req, orgId)
  const { id } = await ctx.params
  if (id !== 'me' && id !== agent.id) throw new HttpError(403, 'Agents can only read their own transcript')

  const db = adminDb()
  const [certs, attempts, signals] = await Promise.all([
    db.from('certifications').select('id, task_ref, score, per_objective, issued_at, expires_at, revoked_at, revoked_reason, archetypes(slug, version)').eq('agent_id', agent.id).order('issued_at', { ascending: false }).limit(50),
    db.from('attempts').select('id, course_id, status, score, per_objective, started_at, finished_at').eq('agent_id', agent.id).order('started_at', { ascending: false }).limit(50),
    db.from('performance_signals').select('id, board_task_id, kind, objective_id, evidence, created_at').eq('agent_id', agent.id).order('created_at', { ascending: false }).limit(50),
  ])

  return json({
    agent: { id: agent.id, board_profile: agent.board_profile, harness: agent.harness, model: agent.model },
    certifications: certs.data ?? [],
    attempts: attempts.data ?? [],
    signals: signals.data ?? [],
  })
})
