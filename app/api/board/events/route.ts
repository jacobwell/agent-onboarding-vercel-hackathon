import { z } from 'zod'
import { handle, json, parseBody } from '@/lib/api'
import { requireAgent, requireApiKey } from '@/lib/auth'
import { adminDb } from '@/lib/supabase/admin'
import { activity, emit } from '@/lib/xapi'

const signal = z.object({
  type: z.enum(['question', 'review_reject', 'rework', 'convention_violation']),
  board_task_id: z.string().trim().min(1).max(200),
  evidence: z.string().max(2000).default(''),
  objective_id: z.string().max(80).nullish(),
})

const completed = z.object({
  type: z.literal('completed'),
  board_task_id: z.string().trim().min(1).max(200),
  task_title: z.string().max(300).default(''),
  questions: z.number().int().min(0).max(1000).default(0),
  review_rejects: z.number().int().min(0).max(1000).default(0),
  tokens: z.number().int().min(0).max(100_000_000).default(0),
  onboarding_tokens: z.number().int().min(0).max(100_000_000).default(0),
  duration_s: z.number().int().min(0).max(864_000).default(0),
})

const schema = z.discriminatedUnion('type', [signal, completed])

/** Watcher sink: the harness or a Board watcher reports lifecycle events for the calling agent. */
export const POST = handle(async (req) => {
  const { orgId } = await requireApiKey(req)
  const agent = await requireAgent(req, orgId)
  const body = await parseBody(req, schema)
  const db = adminDb()

  if (body.type !== 'completed') {
    const { error } = await db.from('performance_signals').insert({
      org_id: orgId,
      agent_id: agent.id,
      board_task_id: body.board_task_id,
      kind: body.type,
      objective_id: body.objective_id ?? null,
      evidence: body.evidence,
    })
    if (error) throw new Error(error.message)
    return json({ recorded: body.type }, 201)
  }

  // Cohort is decided server-side: did this agent hold any valid cert when it finished?
  const { count } = await db
    .from('certifications')
    .select('id', { count: 'exact', head: true })
    .eq('agent_id', agent.id)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
  const cohort = (count ?? 0) > 0 ? 'certified' : 'cold'

  const { error } = await db.from('task_runs').insert({
    org_id: orgId,
    agent_id: agent.id,
    board_task_id: body.board_task_id,
    task_title: body.task_title,
    cohort,
    questions: body.questions,
    review_rejects: body.review_rejects,
    tokens: body.tokens,
    onboarding_tokens: body.onboarding_tokens,
    duration_s: body.duration_s,
    first_pass: body.review_rejects === 0,
  })
  if (error) throw new Error(error.message)

  await emit({
    orgId,
    agent,
    verb: 'completed',
    objectId: activity.boardTask(orgId, body.board_task_id),
    objectName: body.task_title || body.board_task_id,
    result: { completion: true, duration: `PT${body.duration_s}S`, extensions: { tokens: body.tokens, questions: body.questions } },
    extensions: { 'board-task': body.board_task_id },
  })
  return json({ recorded: 'completed', cohort }, 201)
})
