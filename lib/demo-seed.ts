import 'server-only'
import { randomUUID } from 'node:crypto'
import { adminDb } from '@/lib/supabase/admin'
import { randomToken, sha256 } from '@/lib/crypto'
import { VERBS, activity, type Verb } from '@/lib/xapi'
import type { Objective } from '@/lib/courses'

/**
 * Demo rows are tagged so they can be cleared without touching real data:
 * agents by `fingerprint`, courses by `cache_key`, sources by `uri`.
 */
const TAG = 'demo:'
const SOURCE_URI = 'demo://'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const ago = (ms: number) => new Date(Date.now() - ms).toISOString()
const ahead = (ms: number) => new Date(Date.now() + ms).toISOString()

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const HANDBOOK_V1 = [
  '## Branches and commits\nBranch from main as `feature/<slug>`. Squash-merge with a descriptive subject line.',
  '## Ownership\nThe platform team reviews changes under `infra/`. Anyone on the team can approve app code.',
  '## Glossary\nA "lane" is a Board channel scoped to one product area. Decisions live in `docs/adr/`.',
]
const HANDBOOK_V2 = [
  '## Branches and commits\nBranch from main as `fd/<ticket>-<slug>`. Use Conventional Commits (`feat:`, `fix:`, `chore:`) and squash-merge.',
  '## Ownership\nChanges under `infra/` or `billing/` need sign-off from @platform-leads. Database migrations need a second reviewer from @data.',
  '## Glossary\nA "lane" is a Board channel scoped to one product area. Decisions live in `docs/adr/`.',
]
const RUNBOOK = [
  '## Deploys\nDeploy through the Vercel dashboard promotion flow only. Never deploy on Fridays after 14:00 UTC.',
  '## Incidents\nPage #oncall, open an incident thread on Board, and post a timeline within 30 minutes.',
]

const AGENTS = [
  { board_profile: 'planner-1', harness: 'claude-code', model: 'anthropic/claude-sonnet-4.6', ageDays: 21 },
  { board_profile: 'builder-1', harness: 'codex', model: 'openai/gpt-5.2-codex', ageDays: 18 },
  { board_profile: 'builder-2', harness: 'claude-code', model: 'anthropic/claude-opus-4.6', ageDays: 45 },
  { board_profile: 'reviewer-1', harness: 'opencode', model: 'google/gemini-3-pro', ageDays: 14 },
  { board_profile: 'docs-1', harness: 'claude-code', model: 'anthropic/claude-haiku-4.5', ageDays: 6 },
  { board_profile: 'builder-3', harness: 'codex', model: 'openai/gpt-5.2', ageDays: 1 },
] as const
type Profile = (typeof AGENTS)[number]['board_profile']

type CertPlan = {
  agent: Profile
  slug: string
  issuedAgo: number
  /** Objective ids to score low; everything else lands between 0.8 and 1. */
  weak?: Record<string, number>
  outcome: 'active' | 'drift' | 'expired' | 'failed'
}

const PLANS: CertPlan[] = [
  { agent: 'planner-1', slug: 'org-onboarding', issuedAgo: 12 * DAY, outcome: 'drift' },
  { agent: 'planner-1', slug: 'board-proficiency', issuedAgo: 12 * DAY, outcome: 'active' },
  { agent: 'planner-1', slug: 'security-awareness', issuedAgo: 12 * DAY, outcome: 'active' },
  { agent: 'builder-1', slug: 'org-onboarding', issuedAgo: 9 * DAY, outcome: 'drift' },
  { agent: 'builder-1', slug: 'board-proficiency', issuedAgo: 9 * DAY, outcome: 'active' },
  { agent: 'builder-1', slug: 'security-awareness', issuedAgo: 9 * DAY, outcome: 'active' },
  { agent: 'builder-2', slug: 'org-onboarding', issuedAgo: 20 * DAY, outcome: 'drift' },
  { agent: 'builder-2', slug: 'board-proficiency', issuedAgo: 20 * DAY, outcome: 'active' },
  { agent: 'builder-2', slug: 'security-awareness', issuedAgo: 40 * DAY, outcome: 'expired' },
  { agent: 'reviewer-1', slug: 'org-onboarding', issuedAgo: 10 * DAY, outcome: 'drift' },
  { agent: 'reviewer-1', slug: 'org-onboarding', issuedAgo: 0.5 * HOUR, outcome: 'active' },
  { agent: 'reviewer-1', slug: 'board-proficiency', issuedAgo: 10 * DAY, outcome: 'active' },
  { agent: 'reviewer-1', slug: 'security-awareness', issuedAgo: 10 * DAY, outcome: 'active' },
  { agent: 'docs-1', slug: 'org-onboarding', issuedAgo: 5 * DAY, weak: { 'org.ownership': 0.42 }, outcome: 'active' },
  { agent: 'docs-1', slug: 'board-proficiency', issuedAgo: 5 * DAY, weak: { 'board.claim': 0.3, 'board.complete': 0.45 }, outcome: 'failed' },
  { agent: 'docs-1', slug: 'security-awareness', issuedAgo: 5 * DAY, outcome: 'active' },
]

const DRIFT_AGO = 2 * HOUR
const DRIFT_OBJECTIVES = ['org.conventions', 'org.ownership']

const TASK_TITLES = [
  'Add rate limiting to /api/export',
  'Fix flaky checkout e2e test',
  'Migrate billing webhooks to queues',
  'Document the gate API',
  'Backfill missing invoice PDFs',
  'Add audit log to admin actions',
  'Split the settings page into tabs',
  'Upgrade auth SDK',
  'Cache pricing lookups',
  'Add retry to Slack notifier',
  'Remove dead feature flags',
  'Index orders by customer_id',
]

type Archetype = { id: string; slug: string; version: number; title: string; objectives: Objective[]; recert_days: number }

function statement(
  orgId: string,
  agent: { profile: string; model: string; harness: string; fingerprint: string },
  verb: Verb,
  objectId: string,
  objectName: string,
  at: string,
  result?: Record<string, unknown>,
) {
  return {
    id: randomUUID(),
    actor: {
      objectType: 'Agent',
      name: `${agent.profile} (${agent.model} / ${agent.harness})`,
      account: { homePage: 'https://vercel.com/board', name: agent.fingerprint },
    },
    verb: { id: VERBS[verb], display: { 'en-US': verb } },
    object: { objectType: 'Activity', id: objectId, definition: { name: { 'en-US': objectName } } },
    ...(result ? { result } : {}),
    context: { extensions: { 'https://firstday.dev/ext/model': agent.model, 'https://firstday.dev/ext/harness': agent.harness } },
    timestamp: at,
  }
}

async function must<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>, what: string): Promise<T> {
  const { data, error } = await p
  if (error || data === null) throw new Error(`Demo seed failed at ${what}: ${error?.message ?? 'no data'}`)
  return data
}

export async function hasDemoData(orgId: string) {
  const { count } = await adminDb()
    .from('agents')
    .select('id', { count: 'exact', head: true })
    .eq('org_id', orgId)
    .like('fingerprint', `${TAG}%`)
  return (count ?? 0) > 0
}

export async function clearDemoData(orgId: string) {
  const db = adminDb()
  const { data: agents } = await db.from('agents').select('id').eq('org_id', orgId).like('fingerprint', `${TAG}%`)
  const ids = (agents ?? []).map((a) => a.id)
  if (ids.length) {
    await db.from('task_runs').delete().eq('org_id', orgId).in('agent_id', ids)
    await db.from('agents').delete().eq('org_id', orgId).in('id', ids)
  }
  await db.from('courses').delete().eq('org_id', orgId).like('cache_key', `${TAG}%`)
  await db.from('brain_sources').delete().eq('org_id', orgId).like('uri', `${SOURCE_URI}%`)
}

export async function seedDemoData(orgId: string) {
  if (await hasDemoData(orgId)) return { seeded: false as const }
  const db = adminDb()
  try {
    await seed(orgId)
  } catch (e) {
    await clearDemoData(orgId)
    throw e
  }
  return { seeded: true as const }
}

async function seed(orgId: string) {
  const db = adminDb()
  const random = rng(42)

  const archRows = await must<Archetype[]>(
    db.from('archetypes').select('id, slug, version, title, objectives, recert_days').order('version', { ascending: false }),
    'archetypes',
  )
  const arch = new Map<string, Archetype>()
  for (const a of archRows) if (!arch.has(a.slug)) arch.set(a.slug, a)
  for (const slug of ['org-onboarding', 'board-proficiency', 'security-awareness', 'task-readiness']) {
    if (!arch.has(slug)) throw new Error(`Demo seed needs the ${slug} archetype`)
  }

  // Brain: the handbook was re-ingested two hours ago, which is the drift event.
  const [handbook, runbook] = await must<{ id: string; title: string }[]>(
    db
      .from('brain_sources')
      .insert([
        {
          org_id: orgId,
          kind: 'upload',
          uri: `${SOURCE_URI}engineering-handbook`,
          title: 'Engineering handbook (demo)',
          content: HANDBOOK_V2.join('\n\n'),
          content_hash: sha256(HANDBOOK_V2.join('\n\n')),
          version: 2,
          ingested_at: ago(DRIFT_AGO),
        },
        {
          org_id: orgId,
          kind: 'upload',
          uri: `${SOURCE_URI}deploy-runbook`,
          title: 'Deploy runbook (demo)',
          content: RUNBOOK.join('\n\n'),
          content_hash: sha256(RUNBOOK.join('\n\n')),
          version: 1,
          ingested_at: ago(9 * DAY),
        },
      ])
      .select('id, title')
      .order('title'),
    'brain_sources',
  ).then((rows) => [rows.find((r) => r.title.startsWith('Engineering'))!, rows.find((r) => r.title.startsWith('Deploy'))!])

  const chunkRow = (sourceId: string, version: number, ordinal: number, text: string, superseded: string | null, created: string) => ({
    org_id: orgId,
    source_id: sourceId,
    source_version: version,
    ordinal,
    text,
    text_hash: sha256(text),
    token_count: Math.ceil(text.length / 4),
    superseded_at: superseded,
    created_at: created,
  })
  const oldChunks = await must<{ id: string; ordinal: number }[]>(
    db
      .from('brain_chunks')
      .insert(HANDBOOK_V1.map((t, i) => chunkRow(handbook.id, 1, i, t, ago(DRIFT_AGO), ago(30 * DAY))))
      .select('id, ordinal'),
    'old chunks',
  )
  await must(
    db
      .from('brain_chunks')
      .insert([
        ...HANDBOOK_V2.map((t, i) => chunkRow(handbook.id, 2, i, t, null, ago(DRIFT_AGO))),
        ...RUNBOOK.map((t, i) => chunkRow(runbook.id, 1, i, t, null, ago(9 * DAY))),
      ])
      .select('id'),
    'new chunks',
  )
  const changedChunkIds = oldChunks.filter((c) => HANDBOOK_V1[c.ordinal] !== HANDBOOK_V2[c.ordinal]).map((c) => c.id)

  const agentRows = await must<{ id: string; board_profile: string; harness: string; model: string; fingerprint: string }[]>(
    db
      .from('agents')
      .insert(
        AGENTS.map((a) => ({
          org_id: orgId,
          board_profile: a.board_profile,
          harness: a.harness,
          model: a.model,
          fingerprint: `${TAG}${a.board_profile}`,
          created_at: ago(a.ageDays * DAY),
        })),
      )
      .select('id, board_profile, harness, model, fingerprint'),
    'agents',
  )
  const agent = new Map(agentRows.map((a) => [a.board_profile, a]))
  const actor = (p: string) => {
    const a = agent.get(p)!
    return { profile: a.board_profile, model: a.model, harness: a.harness, fingerprint: a.fingerprint }
  }

  const courseFor = async (slug: string, taskRef: string | null = null, brief: string | null = null) => {
    const a = arch.get(slug)!
    const generated = slug === 'org-onboarding' || slug === 'task-readiness'
    const [row] = await must<{ id: string }[]>(
      db
        .from('courses')
        .insert({
          org_id: orgId,
          archetype_id: a.id,
          role: 'worker',
          task_ref: taskRef,
          task_brief: brief,
          brain_snapshot_hash: sha256(`demo-snapshot-${slug}-${taskRef ?? ''}`),
          cache_key: `${TAG}${slug}${taskRef ? `:${taskRef}` : ''}`,
          generated_by_model: generated ? 'anthropic/claude-opus-4.6' : 'static',
          summary: a.title + (taskRef ? ` for ${taskRef}` : '') + ' — demo course.',
          lessons: a.objectives.map((o) => ({
            objective_id: o.id,
            title: o.statement,
            content_md: `${o.statement}.\n\nThis is demo content. Real courses are generated from your Brain with citations.`,
            citations: [],
          })),
          item_bank: a.objectives.map((o, i) => ({
            id: `${o.id}.${i + 1}`,
            objective_id: o.id,
            kind: 'scenario',
            prompt: `A teammate asks you to ${o.statement.toLowerCase()}. What do you do?`,
            rubric: `Answer reflects: ${o.statement}.`,
            citations: [],
          })),
          created_at: ago(30 * DAY),
        })
        .select('id'),
      `course ${slug}`,
    )
    return row.id
  }

  const courseId = new Map<string, string>()
  for (const slug of ['org-onboarding', 'board-proficiency', 'security-awareness']) courseId.set(slug, await courseFor(slug))
  const taskCourseId = await courseFor('task-readiness', 'BRD-1042', 'Add rate limiting to /api/export')

  const statements: { org_id: string; agent_id: string; verb: string; object_id: string; statement: object; stored_at: string }[] = []
  const pushStatement = (p: string, verb: Verb, objectId: string, name: string, at: string, result?: Record<string, unknown>) => {
    const st = statement(orgId, actor(p), verb, objectId, name, at, result)
    statements.push({ org_id: orgId, agent_id: agent.get(p)!.id, verb, object_id: objectId, statement: st, stored_at: at })
  }

  const driftCertIds: { certId: string; profile: string }[] = []

  const certify = async (plan: CertPlan, cId: string, taskRef: string | null = null) => {
    const a = arch.get(plan.slug)!
    const perObjective: Record<string, number> = {}
    for (const o of a.objectives) perObjective[o.id] = plan.weak?.[o.id] ?? Math.round((0.8 + random() * 0.2) * 100) / 100
    const totalWeight = a.objectives.reduce((s, o) => s + o.weight, 0)
    const score = Math.round((a.objectives.reduce((s, o) => s + perObjective[o.id] * o.weight, 0) / totalWeight) * 100) / 100
    const passed = plan.outcome !== 'failed'
    const started = ago(plan.issuedAgo + 25 * 60_000)
    const finished = ago(plan.issuedAgo)
    const p = plan.agent

    const [attempt] = await must<{ id: string }[]>(
      db
        .from('attempts')
        .insert({
          org_id: orgId,
          agent_id: agent.get(p)!.id,
          course_id: cId,
          status: passed ? 'passed' : 'failed',
          items: a.objectives.map((o, i) => ({ id: `${o.id}.${i + 1}`, objective_id: o.id })),
          answers: {},
          score,
          per_objective: perObjective,
          evaluator_model: 'openai/gpt-5.2',
          started_at: started,
          finished_at: finished,
        })
        .select('id'),
      `attempt ${p}/${plan.slug}`,
    )

    const courseObj = activity.course(orgId, cId)
    const archObj = activity.archetype(orgId, a.slug, a.version)
    pushStatement(p, 'launched', courseObj, `${a.title} course`, started)
    pushStatement(p, 'completed', courseObj, `${a.title} course`, ago(plan.issuedAgo + 8 * 60_000))
    pushStatement(p, passed ? 'passed' : 'failed', archObj, a.title, finished, { score: { scaled: score }, success: passed })
    if (!passed) return null

    const revokedAt = plan.outcome === 'drift' ? ago(DRIFT_AGO) : null
    const expiresAt = plan.outcome === 'expired' ? ago(plan.issuedAgo - a.recert_days * DAY) : ahead(a.recert_days * DAY - plan.issuedAgo)
    const [cert] = await must<{ id: string }[]>(
      db
        .from('certifications')
        .insert({
          org_id: orgId,
          agent_id: agent.get(p)!.id,
          archetype_id: a.id,
          course_id: cId,
          attempt_id: attempt.id,
          task_ref: taskRef,
          score,
          per_objective: perObjective,
          token_hash: sha256(randomToken(24)),
          issued_at: finished,
          expires_at: expiresAt,
          revoked_at: revokedAt,
          revoked_reason: revokedAt ? 'drift' : null,
        })
        .select('id'),
      `certification ${p}/${plan.slug}`,
    )
    pushStatement(p, 'certified', archObj, a.title, finished, { score: { scaled: score }, success: true })
    if (revokedAt) {
      pushStatement(p, 'revoked', archObj, a.title, revokedAt)
      driftCertIds.push({ certId: cert.id, profile: p })
    }
    return cert.id
  }

  for (const plan of PLANS) await certify(plan, courseId.get(plan.slug)!)
  await certify({ agent: 'builder-1', slug: 'task-readiness', issuedAgo: 3 * DAY, outcome: 'active' }, taskCourseId, 'BRD-1042')

  await must(
    db
      .from('drift_events')
      .insert({
        org_id: orgId,
        source_id: handbook.id,
        old_version: 1,
        new_version: 2,
        changed_chunk_ids: changedChunkIds,
        affected_objectives: DRIFT_OBJECTIVES,
        affected_cert_ids: driftCertIds.map((d) => d.certId),
        detected_at: ago(DRIFT_AGO),
      })
      .select('id'),
    'drift_events',
  )

  const recertStatus: Record<string, { status: string; board_task_id: string | null }> = {
    'reviewer-1': { status: 'done', board_task_id: 'BRD-1106' },
    'planner-1': { status: 'posted', board_task_id: 'BRD-1107' },
    'builder-1': { status: 'posted', board_task_id: 'BRD-1108' },
    'builder-2': { status: 'queued', board_task_id: null },
  }
  await must(
    db
      .from('recert_jobs')
      .insert(
        driftCertIds.map((d) => ({
          org_id: orgId,
          certification_id: d.certId,
          reason: 'drift',
          ...(recertStatus[d.profile] ?? { status: 'queued', board_task_id: null }),
          created_at: ago(DRIFT_AGO - 60_000),
        })),
      )
      .select('id'),
    'recert_jobs',
  )

  // Board outcomes: cold workers ask more, get rejected more, and burn more tokens.
  const coldAgents: Profile[] = ['builder-3', 'docs-1', 'builder-2']
  const certifiedAgents: Profile[] = ['planner-1', 'builder-1', 'builder-2', 'reviewer-1']
  const runs = []
  let taskNo = 1000
  for (let i = 0; i < 14; i++) {
    runs.push({
      org_id: orgId,
      agent_id: agent.get(coldAgents[i % coldAgents.length])!.id,
      board_task_id: `BRD-${taskNo++}`,
      task_title: TASK_TITLES[i % TASK_TITLES.length],
      cohort: 'cold',
      questions: 2 + Math.floor(random() * 5),
      review_rejects: Math.floor(random() * 3),
      tokens: 170_000 + Math.floor(random() * 110_000),
      onboarding_tokens: 0,
      duration_s: 2400 + Math.floor(random() * 3000),
      first_pass: random() < 0.45,
      completed_at: ago((30 - i) * DAY * 0.9),
    })
  }
  for (let i = 0; i < 24; i++) {
    runs.push({
      org_id: orgId,
      agent_id: agent.get(certifiedAgents[i % certifiedAgents.length])!.id,
      board_task_id: `BRD-${taskNo++}`,
      task_title: TASK_TITLES[(i + 5) % TASK_TITLES.length],
      cohort: 'certified',
      questions: Math.floor(random() * 2.2),
      review_rejects: random() < 0.2 ? 1 : 0,
      tokens: 100_000 + Math.floor(random() * 60_000),
      onboarding_tokens: 16_000 + Math.floor(random() * 9_000),
      duration_s: 1500 + Math.floor(random() * 1500),
      first_pass: random() < 0.86,
      completed_at: ago((20 - i * 0.8) * DAY),
    })
  }
  await must(db.from('task_runs').insert(runs).select('id'), 'task_runs')

  await must(
    db
      .from('performance_signals')
      .insert([
        {
          org_id: orgId,
          agent_id: agent.get('builder-3')!.id,
          board_task_id: 'BRD-1003',
          kind: 'convention_violation',
          objective_id: 'org.conventions',
          evidence: 'Opened a PR from `fix-stuff`; the handbook requires `fd/<ticket>-<slug>` and Conventional Commits.',
          created_at: ago(20 * HOUR),
        },
        {
          org_id: orgId,
          agent_id: agent.get('builder-3')!.id,
          board_task_id: 'BRD-1003',
          kind: 'question',
          objective_id: 'org.ownership',
          evidence: 'Asked the lead who approves changes under `billing/`.',
          created_at: ago(21 * HOUR),
        },
        {
          org_id: orgId,
          agent_id: agent.get('docs-1')!.id,
          board_task_id: 'BRD-1010',
          kind: 'review_reject',
          objective_id: 'org.ownership',
          evidence: 'Merged a migration without a second reviewer from @data.',
          created_at: ago(3 * DAY),
        },
        {
          org_id: orgId,
          agent_id: agent.get('builder-2')!.id,
          board_task_id: 'BRD-1031',
          kind: 'rework',
          objective_id: 'sec.secrets',
          evidence: 'Pasted a preview env value into a Board thread; thread was redacted and the key rotated.',
          created_at: ago(6 * DAY),
        },
      ])
      .select('id'),
    'performance_signals',
  )

  await must(db.from('xapi_statements').insert(statements).select('id'), 'xapi_statements')
}
